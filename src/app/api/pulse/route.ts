import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [topContributors, popularScholarships, hottestGroups] = await Promise.all([
      prisma.userAccount.findMany({
        where: { role: "STUDENT", scoutPoints: { gt: 0 } },
        select: {
          id: true,
          name: true,
          scoutPoints: true,
          activeBadge: true,
          _count: {
            select: {
              createdScholarships: { where: { status: "PUBLISHED" } },
            },
          },
        },
        orderBy: [{ scoutPoints: "desc" }, { createdAt: "asc" }],
        take: 10,
      }),
      prisma.scholarship.findMany({
        where: { status: "PUBLISHED", isArchived: false },
        select: {
          id: true,
          title: true,
          provider: true,
          awardAmount: true,
          deadlineDate: true,
          viewsCount: true,
          _count: { select: { trackers: true, applications: true } },
        },
        orderBy: [{ trackers: { _count: "desc" } }, { viewsCount: "desc" }],
        take: 6,
      }),
      prisma.announcementGroup.findMany({
        where: { isPrivate: false },
        select: {
          id: true,
          name: true,
          description: true,
          category: true,
          inviteCode: true,
          isOfficialProvider: true,
          _count: { select: { members: true, messages: true } },
        },
        orderBy: [{ messages: { _count: "desc" } }, { members: { _count: "desc" } }],
        take: 6,
      }),
    ]);

    return NextResponse.json({
      topContributors,
      popularScholarships,
      hottestGroups,
    });
  } catch (error) {
    console.error("Pulse dashboard error:", error);
    return NextResponse.json({ error: "Failed to load Community Pulse" }, { status: 500 });
  }
}
