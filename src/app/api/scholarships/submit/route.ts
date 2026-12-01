import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please log in again to submit." }, { status: 401 });
    }

    const body = await req.json();
    const title = String(body.title || "").trim();
    const provider = String(body.provider || "").trim();
    const description = String(body.description || "").trim();
    const rawAppLink = String(body.applicationLink || "").trim();
    const applicationLink = /^(none|null|n\/a)$/i.test(rawAppLink) ? "" : rawAppLink;

    const requiredDocuments = Array.isArray(body.requiredDocuments)
      ? body.requiredDocuments.map((item: unknown) => String(item).trim()).filter(Boolean)
      : [];

    if (!title || !provider) {
      return NextResponse.json(
        { error: "Please fill in the Scholarship Title and Sponsor / Provider." },
        { status: 400 }
      );
    }

    if (
      applicationLink &&
      /facebook\.com|fb\.watch|instagram\.com|tiktok\.com/i.test(applicationLink)
    ) {
      return NextResponse.json(
        {
          error:
            "Please paste the direct application form or portal link, or leave it blank for walk-in / office filing.",
        },
        { status: 400 }
      );
    }

    const normalizedKey = applicationLink
      ? `${applicationLink.toLowerCase().replace(/\/+$/, "")}::${title.toLowerCase()}`
      : `${provider.toLowerCase()}::${title.toLowerCase()}`;
    const contentHash = crypto.createHash("sha256").update(normalizedKey).digest("hex");

    const duplicate = await prisma.scholarship.findFirst({
      where: {
        OR: [
          { contentHash },
          ...(applicationLink ? [{ applicationLink: { equals: applicationLink } }] : []),
        ],
      },
      select: { id: true, title: true },
    });

    if (duplicate) {
      return NextResponse.json(
        { error: `This scholarship is already listed in Iskolarium ("${duplicate.title}").` },
        { status: 409 }
      );
    }

    const parsedDeadline =
      body.deadlineDate && !Number.isNaN(Date.parse(body.deadlineDate))
        ? new Date(body.deadlineDate)
        : null;

    const created = await prisma.scholarship.create({
      data: {
        title,
        provider,
        description: description || `${provider} scholarship opportunity.`,
        requiredDocuments,
        awardAmount: body.awardAmount || null,
        deadlineDate: parsedDeadline,
        applicationLink,
        contentHash,
        submissionSource: "STUDENT_TIP",
        aiConfidenceScore: typeof body.confidenceScore === "number" ? body.confidenceScore : null,
        status: "DRAFT",
        authorId: user.id,
        criteria: {
          create: {
            minGwa: typeof body.minGwa === "number" ? body.minGwa : null,
            maxIncomeBracket: body.maxIncomeBracket || null,
            targetCity: body.targetCity || null,
            targetUniversity: body.targetUniversity || null,
            targetProgram: body.targetProgram || null,
            lastAiUpdate: new Date(),
          },
        },
      },
      include: { criteria: true },
    });

    return NextResponse.json(
      {
        scholarship: created,
        message: "Thanks for sharing! You'll earn +50 Iskolar Scout Points once verified.",
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("Student scholarship submit error:", err);
    const detail = err instanceof Error ? err.message : "Unexpected database error";
    return NextResponse.json(
      { error: `Could not save submission: ${detail}` },
      { status: 500 }
    );
  }
}
