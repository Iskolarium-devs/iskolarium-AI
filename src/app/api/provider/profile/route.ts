import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/provider/profile - Fetch provider organization profile
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "PROVIDER") {
      return NextResponse.json({ error: "Provider account required." }, { status: 403 });
    }

    const provider = await prisma.userAccount.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizationName: true,
        organizationType: true,
        officialWebsiteUrl: true,
        verificationProofUrl: true,
        verificationStatus: true,
        providerTier: true,
        annualExpiresAt: true,
        campaignCredits: true,
        createdAt: true,
        providerProfile: {
          select: {
            id: true,
            organizationName: true,
            organizationType: true,
            officialWebsiteUrl: true,
            verificationProofUrl: true,
            verificationStatus: true,
            providerTier: true,
            campaignCredits: true,
            createdAt: true,
          },
        },
      },
    });

    if (!provider) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    return NextResponse.json({ provider });
  } catch (error) {
    console.error("Fetch provider profile error:", error);
    return NextResponse.json({ error: "Failed to fetch provider profile" }, { status: 500 });
  }
}

// PUT /api/provider/profile - Update provider organization profile
export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "PROVIDER") {
      return NextResponse.json({ error: "Provider account required." }, { status: 403 });
    }

    const body = await req.json();
    const {
      organizationName,
      organizationType,
      officialWebsiteUrl,
      verificationProofUrl,
    } = body;

    // Update both UserAccount and ProviderProfile
    const updatedUser = await prisma.userAccount.update({
      where: { id: user.id },
      data: {
        organizationName: organizationName?.trim() || null,
        organizationType: organizationType?.trim() || null,
        officialWebsiteUrl: officialWebsiteUrl?.trim() || null,
        verificationProofUrl: verificationProofUrl?.trim() || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizationName: true,
        organizationType: true,
        officialWebsiteUrl: true,
        verificationProofUrl: true,
        verificationStatus: true,
        providerTier: true,
        annualExpiresAt: true,
        campaignCredits: true,
        createdAt: true,
        providerProfile: {
          select: {
            id: true,
            organizationName: true,
            organizationType: true,
            officialWebsiteUrl: true,
            verificationProofUrl: true,
            verificationStatus: true,
            providerTier: true,
            campaignCredits: true,
            createdAt: true,
          },
        },
      },
    });

    // Also update ProviderProfile if it exists
    await prisma.providerProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        organizationName: updatedUser.organizationName || "",
        organizationType: updatedUser.organizationType || "NGO",
        officialWebsiteUrl: updatedUser.officialWebsiteUrl,
        verificationProofUrl: updatedUser.verificationProofUrl,
        verificationStatus: updatedUser.verificationStatus,
        providerTier: updatedUser.providerTier,
        campaignCredits: updatedUser.campaignCredits,
      },
      update: {
        organizationName: updatedUser.organizationName || "",
        organizationType: updatedUser.organizationType || "NGO",
        officialWebsiteUrl: updatedUser.officialWebsiteUrl,
        verificationProofUrl: updatedUser.verificationProofUrl,
        verificationStatus: updatedUser.verificationStatus,
        providerTier: updatedUser.providerTier,
        campaignCredits: updatedUser.campaignCredits,
      },
    });

    return NextResponse.json({ provider: updatedUser });
  } catch (error) {
    console.error("Update provider profile error:", error);
    return NextResponse.json({ error: "Failed to update provider profile" }, { status: 500 });
  }
}