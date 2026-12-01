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
import {
  applicationFileExists,
  parseInternalFileUrl,
} from "@/lib/file-storage";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

async function validateDocumentsAndAnswers(
  studentId: string,
  rawDocLinks: unknown,
  rawAnswers: unknown,
  requiredDocuments: string[],
  customQuestions: string[]
): Promise<
  | {
      ok: true;
      documentLinks: DocumentLinkItem[];
      answers: QuestionAnswerItem[];
    }
  | { ok: false; error: string }
> {
  const inputLinks = Array.isArray(rawDocLinks) ? rawDocLinks : [];
  const linkMap = new Map<string, DocumentLinkItem>();
  const normalizedLinks: DocumentLinkItem[] = [];

  for (const entry of inputLinks) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Partial<DocumentLinkItem>;
    const label = typeof raw.label === "string" ? raw.label.trim() : "";
    const url = typeof raw.url === "string" ? raw.url.trim() : "";
    if (!label || !url) continue;

    const parsedInternal = parseInternalFileUrl(url);
    if (parsedInternal) {
      if (parsedInternal.studentId !== studentId) {
        return {
          ok: false,
          error: `Uploaded file for "${label}" does not belong to your account.`,
        };
      }
      const exists = await applicationFileExists(
        parsedInternal.studentId,
        parsedInternal.filename
      );
      if (!exists) {
        return {
          ok: false,
          error: `Uploaded file for "${label}" could not be found. Please re-upload it.`,
        };
      }

      const item: DocumentLinkItem = {
        label,
        url,
        storageKey: parsedInternal.storageKey,
        fileName:
          typeof raw.fileName === "string" && raw.fileName.trim()
            ? raw.fileName.trim().slice(0, 120)
            : parsedInternal.filename,
        mimeType:
          typeof raw.mimeType === "string" && raw.mimeType.trim()
            ? raw.mimeType.trim()
            : undefined,
        sizeBytes:
          typeof raw.sizeBytes === "number" && Number.isFinite(raw.sizeBytes)
            ? raw.sizeBytes
            : undefined,
        source: "UPLOAD",
      };
      linkMap.set(label.toLowerCase(), item);
      normalizedLinks.push(item);
      continue;
    }

    if (!isValidHttpsUrl(url)) {
      return {
        ok: false,
        error: `Document for "${label}" must be an uploaded PDF/image or a valid https:// link.`,
      };
    }

    const externalItem: DocumentLinkItem = {
      label,
      url,
      source: "LINK",
    };
    linkMap.set(label.toLowerCase(), externalItem);
    normalizedLinks.push(externalItem);
  }

  for (const reqDoc of requiredDocuments) {
    if (!linkMap.has(reqDoc.toLowerCase())) {
      return {
        ok: false,
        error: `Please upload a file or provide a valid https:// link for "${reqDoc}".`,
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

    const validated = await validateDocumentsAndAnswers(
      user.id,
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

    const rawAnswers =
      body?.answers !== undefined ? body.answers : existing.answersJson;

    const validated = await validateDocumentsAndAnswers(
      user.id,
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
