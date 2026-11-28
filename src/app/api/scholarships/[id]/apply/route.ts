import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  evaluateStudentForScholarship,
  isValidHttpsUrl,
  parseJsonStringArray,
  type DocumentLinkItem,
  type QuestionAnswerItem,
} from "@/lib/gatekeeper";

type Params = { params: Promise<{ id: string }> };

function validateDocumentsAndAnswers(
  rawDocLinks: unknown,
  rawAnswers: unknown,
  requiredDocuments: string[],
  customQuestions: string[]
):
  | {
      ok: true;
      documentLinks: DocumentLinkItem[];
      answers: QuestionAnswerItem[];
    }
  | { ok: false; error: string } {
  const inputLinks = Array.isArray(rawDocLinks) ? rawDocLinks : [];
  const linkMap = new Map<string, string>();
  const normalizedLinks: DocumentLinkItem[] = [];

  for (const entry of inputLinks) {
    if (!entry || typeof entry !== "object") continue;
    const label =
      typeof (entry as { label?: unknown }).label === "string"
        ? (entry as { label: string }).label.trim()
        : "";
    const url =
      typeof (entry as { url?: unknown }).url === "string"
        ? (entry as { url: string }).url.trim()
        : "";
    if (!label) continue;
    if (url && !isValidHttpsUrl(url)) {
      return {
        ok: false,
        error: `Document link for "${label}" must be a valid https:// URL.`,
      };
    }
    if (url) {
      linkMap.set(label.toLowerCase(), url);
      normalizedLinks.push({ label, url });
    }
  }

  for (const reqDoc of requiredDocuments) {
    const matchedUrl = linkMap.get(reqDoc.toLowerCase());
    if (!matchedUrl || !isValidHttpsUrl(matchedUrl)) {
      return {
        ok: false,
        error: `Please provide a valid https:// link for "${reqDoc}".`,
      };
    }
  }

  const inputAnswers = Array.isArray(rawAnswers) ? rawAnswers : [];
  const answerMap = new Map<string, string>();
  for (const entry of inputAnswers) {
    if (!entry || typeof entry !== "object") continue;
    const question =
      typeof (entry as { question?: unknown }).question === "string"
        ? (entry as { question: string }).question.trim()
        : "";
    const answer =
      typeof (entry as { answer?: unknown }).answer === "string"
        ? (entry as { answer: string }).answer.trim()
        : "";
    if (question) {
      answerMap.set(question.toLowerCase(), answer);
    }
  }

  const normalizedAnswers: QuestionAnswerItem[] = [];
  for (const question of customQuestions) {
    const answer = answerMap.get(question.toLowerCase()) ?? "";
    if (!answer) {
      return {
        ok: false,
        error: `Please answer the screening question: "${question}".`,
      };
    }
    if (answer.length > 1000) {
      return {
        ok: false,
        error: `Answer for "${question}" must be under 1,000 characters.`,
      };
    }
    normalizedAnswers.push({ question, answer });
  }

  return {
    ok: true,
    documentLinks: normalizedLinks,
    answers: normalizedAnswers,
  };
}

// GET /api/scholarships/[id]/apply — Check if the logged-in student already applied
export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ application: null });
    }

    const { id } = await params;
    const application = await prisma.application.findUnique({
      where: {
        scholarshipId_studentId: {
          scholarshipId: id,
          studentId: user.id,
        },
      },
      include: {
        scholarship: {
          select: {
            id: true,
            title: true,
            linkedGroupId: true,
            linkedGroup: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    return NextResponse.json({ application });
  } catch (error) {
    console.error("Get application error:", error);
    return NextResponse.json(
      { error: "Failed to check application status." },
      { status: 500 }
    );
  }
}

// POST /api/scholarships/[id]/apply — Submit a direct in-app scholarship application
export async function POST(req: Request, { params }: Params) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please log in to apply." }, { status: 401 });
    }
    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Only student accounts can submit scholarship applications." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const scholarship = await prisma.scholarship.findUnique({
      where: { id },
      include: { criteria: true },
    });

    if (!scholarship || scholarship.status !== "PUBLISHED" || scholarship.isArchived) {
      return NextResponse.json(
        { error: "Scholarship not found or no longer active." },
        { status: 404 }
      );
    }

    if (scholarship.applicationMode !== "DIRECT_IN_APP") {
      return NextResponse.json(
        { error: "This scholarship accepts applications via external portal only." },
        { status: 400 }
      );
    }

    if (scholarship.deadlineDate && new Date(scholarship.deadlineDate) < new Date()) {
      return NextResponse.json(
        { error: "The application deadline for this scholarship has passed." },
        { status: 400 }
      );
    }

    const existing = await prisma.application.findUnique({
      where: {
        scholarshipId_studentId: {
          scholarshipId: id,
          studentId: user.id,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "You have already submitted an application for this scholarship." },
        { status: 409 }
      );
    }

    const body = await req.json();
    const requiredDocuments = parseJsonStringArray(scholarship.requiredDocuments);
    const customQuestions = parseJsonStringArray(scholarship.customQuestions);

    const validated = validateDocumentsAndAnswers(
      body?.documentLinks,
      body?.answers,
      requiredDocuments,
      customQuestions
    );

    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: user.id },
    });

    const evaluation = evaluateStudentForScholarship(
      studentProfile,
      scholarship.criteria,
      {
        id: scholarship.id,
        title: scholarship.title,
        provider: scholarship.provider,
      }
    );

    const application = await prisma.$transaction(async (tx) => {
      const created = await tx.application.create({
        data: {
          scholarshipId: scholarship.id,
          studentId: user.id,
          status: "SUBMITTED",
          matchScoreSnapshot: evaluation.matchScoreSnapshot,
          passedHardGates: evaluation.passedHardGates,
          gateFailureReasons: evaluation.gateFailureReasons,
          scoreBreakdownJson: evaluation.scoreBreakdownJson,
          documentLinksJson: validated.documentLinks as unknown as object,
          answersJson: validated.answers as unknown as object,
        },
      });

      // Keep student's Saved & Applied Tracker in sync
      await tx.applicationTracker.upsert({
        where: {
          userId_scholarshipId: {
            userId: user.id,
            scholarshipId: scholarship.id,
          },
        },
        update: {
          status: "SUBMITTED",
          progressPercentage: 100.0,
        },
        create: {
          userId: user.id,
          scholarshipId: scholarship.id,
          status: "SUBMITTED",
          progressPercentage: 100.0,
          checklistItems: {
            create: (requiredDocuments.length > 0
              ? requiredDocuments
              : ["Direct Application Package"]
            ).map((title) => ({
              title,
              isCompleted: true,
            })),
          },
        },
      });

      return created;
    });

    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    console.error("Submit direct application error:", error);
    return NextResponse.json(
      { error: "Failed to submit application." },
      { status: 500 }
    );
  }
}

// PATCH /api/scholarships/[id]/apply — Resubmit revised documents & answers when NEEDS_REVISION
export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Only student accounts can revise applications." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const existing = await prisma.application.findUnique({
      where: {
        scholarshipId_studentId: {
          scholarshipId: id,
          studentId: user.id,
        },
      },
      include: {
        scholarship: {
          select: {
            requiredDocuments: true,
            customQuestions: true,
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Application not found." },
        { status: 404 }
      );
    }

    if (existing.status !== "NEEDS_REVISION") {
      return NextResponse.json(
        { error: 'Only applications marked "Needs Revision" can be resubmitted.' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const requiredDocuments = parseJsonStringArray(existing.scholarship.requiredDocuments);
    const customQuestions = parseJsonStringArray(existing.scholarship.customQuestions);

    // If answers weren't edited during revision, preserve existing answers
    const rawAnswers =
      body?.answers !== undefined ? body.answers : existing.answersJson;

    const validated = validateDocumentsAndAnswers(
      body?.documentLinks,
      rawAnswers,
      requiredDocuments,
      customQuestions
    );

    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const updated = await prisma.application.update({
      where: { id: existing.id },
      data: {
        documentLinksJson: validated.documentLinks as unknown as object,
        answersJson: validated.answers as unknown as object,
        status: "SUBMITTED",
      },
    });

    return NextResponse.json({ application: updated });
  } catch (error) {
    console.error("Revise direct application error:", error);
    return NextResponse.json(
      { error: "Failed to resubmit application." },
      { status: 500 }
    );
  }
}
