import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireProvider, devError } from "@/lib/provider-auth";

// GET /api/provider - Provider Portal overview stats
export async function GET() {
  const auth = await requireProvider();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const [totalScholarships, publishedScholarships, draftScholarships, profile] =
      await Promise.all([
        prisma.scholarship.count({ where: { authorId: auth.userId } }),
        prisma.scholarship.count({ where: { authorId: auth.userId, status: "PUBLISHED" } }),
        prisma.scholarship.count({ where: { authorId: auth.userId, status: "DRAFT" } }),
        prisma.providerProfile.findUnique({
          where: { userId: auth.userId },
          select: {
            organizationName: true,
            verificationStatus: true,
            providerTier: true,
            campaignCredits: true,
          },
        }),
      ]);

    return NextResponse.json({
      totalScholarships: totalScholarships ?? 0,
      publishedScholarships: publishedScholarships ?? 0,
      draftScholarships: draftScholarships ?? 0,
      organizationName: profile?.organizationName ?? null,
      verificationStatus: profile?.verificationStatus ?? "NONE",
      providerTier: profile?.providerTier ?? "BASIC",
      campaignCredits: profile?.campaignCredits ?? 0,
    });
  } catch (error) {
    console.error("Provider overview error:", error);
    return NextResponse.json(
      { error: "Failed to load provider overview", detail: devError(error) },
      { status: 500 }
    );
  }
}
