import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/admin/metrics - Platform aggregate counts
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
    }

    const [
      totalUsers,
      totalStudents,
      totalAdmins,
      activeScholarships,
      draftScholarships,
      trackedApplications,
      completedApplications,
      totalForumPosts,
      resolvedForumPosts,
      totalComments,
    ] = await Promise.all([
      prisma.userAccount.count(),
      prisma.userAccount.count({ where: { role: "STUDENT" } }),
      prisma.userAccount.count({ where: { role: "ADMIN" } }),
      prisma.scholarship.count({ where: { status: "PUBLISHED" } }),
      prisma.scholarship.count({ where: { status: "DRAFT" } }),
      prisma.applicationTracker.count(),
      prisma.applicationTracker.count({ where: { progressPercentage: 100 } }),
      prisma.forumPost.count(),
      prisma.forumPost.count({ where: { isResolved: true } }),
      prisma.comment.count(),
    ]);

    return NextResponse.json({
      metrics: {
        totalUsers,
        totalStudents,
        totalAdmins,
        activeScholarships,
        draftScholarships,
        trackedApplications,
        completedApplications,
        totalForumPosts,
        resolvedForumPosts,
        totalComments,
      },
    });
  } catch (error) {
    console.error("Metrics error:", error);
    return NextResponse.json({ error: "Failed to fetch metrics" }, { status: 500 });
  }
}
