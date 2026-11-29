import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "PROVIDER") {
      return NextResponse.json(
        { error: "Provider account required." },
        { status: 403 }
      );
    }

    const provider = await prisma.userAccount.findUnique({
      where: { id: sessionUser.id },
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
      },
    });

    if (!provider) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const scholarships = await prisma.scholarship.findMany({
      where: { providerUserId: provider.id },
      include: {
        criteria: true,
        linkedGroup: {
          select: { id: true, name: true },
        },
        _count: {
          select: { trackers: true, reminders: true, applications: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const officialGroups = await prisma.announcementGroup.findMany({
      where: { creatorId: provider.id },
      include: {
        _count: {
          select: { members: true, messages: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const totalGrants = scholarships.length;
    const publishedGrants = scholarships.filter(
      (s) => s.status === "PUBLISHED" && !s.isArchived
    ).length;
    const draftGrants = scholarships.filter(
      (s) => s.status === "DRAFT" && !s.isArchived
    ).length;
    const archivedGrants = scholarships.filter((s) => s.isArchived).length;
    const totalViews = scholarships.reduce((sum, s) => sum + s.viewsCount, 0);
    const totalTrackers = scholarships.reduce((sum, s) => sum + s._count.trackers, 0);
    const totalApplications = scholarships.reduce(
      (sum, s) => sum + s._count.applications,
      0
    );
    const officialGroupsCount = officialGroups.length;
    const officialGroupMembersCount = officialGroups.reduce(
      (sum, g) => sum + g._count.members,
      0
    );

    return NextResponse.json({
      provider,
      stats: {
        totalGrants,
        publishedGrants,
        draftGrants,
        archivedGrants,
        totalViews,
        totalTrackers,
        totalApplications,
        officialGroupsCount,
        officialGroupMembersCount,
      },
      scholarships,
      officialGroups: officialGroups.map((g) => ({
        id: g.id,
        name: g.name,
        description: g.description,
        inviteCode: g.inviteCode,
        category: g.category,
        announcementOnly: g.announcementOnly,
        isOfficialProvider: g.isOfficialProvider,
        isPrivate: g.isPrivate,
        createdAt: g.createdAt,
        memberCount: g._count.members,
        messageCount: g._count.messages,
      })),
    });
  } catch (error) {
    console.error("Provider overview error:", error);
    return NextResponse.json(
      { error: "Failed to load provider overview." },
      { status: 500 }
    );
  }
}
