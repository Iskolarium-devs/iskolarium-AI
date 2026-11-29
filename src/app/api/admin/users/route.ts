import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/admin/users - List users with status and profile info
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const users = await prisma.userAccount.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        hasSelectedRole: true,
        organizationName: true,
        organizationType: true,
        officialWebsiteUrl: true,
        verificationProofUrl: true,
        verificationStatus: true,
        providerTier: true,
        annualExpiresAt: true,
        campaignCredits: true,
        createdAt: true,
        studentProfile: {
          select: {
            university: true,
            program: true,
            gwa: true,
            city: true,
          },
        },
        _count: {
          select: {
            trackers: true,
            forumPosts: true,
            comments: true,
            providerScholarships: true,
            createdGroups: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error("List users error:", error);
    return NextResponse.json({ error: "Failed to list users" }, { status: 500 });
  }
}

// PATCH /api/admin/users - Update user status, verificationStatus, or manual billing overrides
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const {
      userId,
      status,
      verificationStatus,
      grantCampaignCredit,
      toggleAnnualPartner,
    } = await req.json();

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const updateData: Record<string, unknown> = {};

    if (status !== undefined) {
      if (!["ACTIVE", "INACTIVE", "BANNED"].includes(status)) {
        return NextResponse.json(
          { error: "Valid status (ACTIVE, INACTIVE, BANNED) required" },
          { status: 400 }
        );
      }
      if (userId === user.id && status === "BANNED") {
        return NextResponse.json({ error: "Cannot ban your own account" }, { status: 400 });
      }
      updateData.status = status;
    }

    if (verificationStatus !== undefined) {
      if (!["NONE", "PENDING", "VERIFIED", "REJECTED"].includes(verificationStatus)) {
        return NextResponse.json(
          { error: "Valid verificationStatus (NONE, PENDING, VERIFIED, REJECTED) required" },
          { status: 400 }
        );
      }
      updateData.verificationStatus = verificationStatus;
    }

    if (grantCampaignCredit || toggleAnnualPartner) {
      const targetUser = await prisma.userAccount.findUnique({
        where: { id: userId },
        select: { id: true, role: true, providerTier: true },
      });

      if (!targetUser || targetUser.role !== "PROVIDER") {
        return NextResponse.json(
          { error: "Billing overrides apply to PROVIDER accounts only." },
          { status: 400 }
        );
      }

      if (grantCampaignCredit) {
        updateData.campaignCredits = { increment: 1 };
      }

      if (toggleAnnualPartner) {
        if (targetUser.providerTier === "ANNUAL") {
          updateData.providerTier = "FREE";
          updateData.annualExpiresAt = null;
        } else {
          updateData.providerTier = "ANNUAL";
          updateData.annualExpiresAt = new Date(
            Date.now() + 365 * 24 * 60 * 60 * 1000
          );
        }
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "Provide an update field (status, verificationStatus, or billing override)" },
        { status: 400 }
      );
    }

    const updatedUser = await prisma.userAccount.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        verificationStatus: true,
        organizationName: true,
        providerTier: true,
        annualExpiresAt: true,
        campaignCredits: true,
      },
    });

    // Keep AnnouncementGroup.isOfficialProvider in sync when provider verification changes
    if (verificationStatus === "VERIFIED" && updatedUser.role === "PROVIDER") {
      await prisma.announcementGroup.updateMany({
        where: { creatorId: updatedUser.id },
        data: { isOfficialProvider: true },
      });
    } else if (
      (verificationStatus === "REJECTED" || verificationStatus === "NONE") &&
      updatedUser.role === "PROVIDER"
    ) {
      await prisma.announcementGroup.updateMany({
        where: { creatorId: updatedUser.id },
        data: { isOfficialProvider: false },
      });
    }

    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}
