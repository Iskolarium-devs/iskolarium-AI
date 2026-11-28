import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireProvider, devError } from "@/lib/provider-auth";

const ORGANIZATION_TYPES = [
  "GovernmentLGU",
  "UniversitySchool",
  "CorporateCSRFoundation",
  "NGO",
] as const;

// GET /api/provider/profile - Fetch provider organization profile
export async function GET() {
  const auth = await requireProvider();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const profile = await prisma.providerProfile.findUnique({
      where: { userId: auth.userId },
    });

    return NextResponse.json({ profile });
  } catch (error) {
    console.error("Provider profile error:", error);
    return NextResponse.json(
      { error: "Failed to fetch provider profile", detail: devError(error) },
      { status: 500 }
    );
  }
}

// PATCH /api/provider/profile - Upsert provider organization profile
export async function PATCH(req: Request) {
  const auth = await requireProvider();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const { organizationName, organizationType, officialWebsiteUrl, verificationProofUrl } = body;

    if (!organizationName || String(organizationName).trim() === "") {
      return NextResponse.json({ error: "Organization name is required" }, { status: 400 });
    }

    if (organizationType && !ORGANIZATION_TYPES.includes(organizationType)) {
      return NextResponse.json(
        { error: `organizationType must be one of: ${ORGANIZATION_TYPES.join(", ")}` },
        { status: 400 }
      );
    }

    const existing = await prisma.providerProfile.findUnique({
      where: { userId: auth.userId },
      select: { verificationStatus: true },
    });

    // Submitting a proof link promotes an unsubmitted org into the admin review queue.
    const currentStatus = existing?.verificationStatus ?? "NONE";
    const submittedProof = Boolean(verificationProofUrl && String(verificationProofUrl).trim() !== "");
    const verificationStatus =
      currentStatus === "NONE" && submittedProof ? "PENDING" : currentStatus;

    const data = {
      organizationName: String(organizationName).trim(),
      organizationType: organizationType ?? "NGO",
      officialWebsiteUrl: officialWebsiteUrl ? String(officialWebsiteUrl).trim() : null,
      verificationProofUrl: verificationProofUrl ? String(verificationProofUrl).trim() : null,
      verificationStatus,
    };

    const profile = await prisma.providerProfile.upsert({
      where: { userId: auth.userId },
      create: { userId: auth.userId, ...data },
      update: data,
    });

    return NextResponse.json({ profile });
  } catch (error) {
    console.error("Update provider profile error:", error);
    return NextResponse.json(
      { error: "Failed to update provider profile", detail: devError(error) },
      { status: 500 }
    );
  }
}
