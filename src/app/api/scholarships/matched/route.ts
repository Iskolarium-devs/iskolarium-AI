import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isEligible } from "@/lib/matching";

// GET /api/scholarships/matched - Return published, non-expired scholarships matched to student
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const filterExpired = searchParams.get("includeExpired") !== "true";

    const now = new Date();

    // Fetch student's profile if authenticated
    let studentProfile = null;
    if (user) {
      studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.id },
      });
    }

    // Query published scholarships
    const publishedScholarships = await prisma.scholarship.findMany({
      where: {
        status: "PUBLISHED",
        ...(filterExpired && {
          OR: [{ deadlineDate: null }, { deadlineDate: { gte: now } }],
        }),
      },
      include: {
        criteria: true,
        author: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!studentProfile) {
      // Return list annotated with hasProfile: false
      return NextResponse.json({
        hasProfile: false,
        totalPublished: publishedScholarships.length,
        scholarships: publishedScholarships.map((s) => ({
          ...s,
          isMatched: true, // all visible if no profile set
        })),
      });
    }

    // Apply smart matching
    const evaluated = publishedScholarships.map((s) => ({
      ...s,
      isMatched: isEligible(studentProfile, s.criteria),
    }));

    const matchedOnly = evaluated.filter((s) => s.isMatched);

    return NextResponse.json({
      hasProfile: true,
      profile: studentProfile,
      totalPublished: publishedScholarships.length,
      matchedCount: matchedOnly.length,
      scholarships: evaluated,
    });
  } catch (error) {
    console.error("Match scholarships error:", error);
    return NextResponse.json({ error: "Failed to match scholarships" }, { status: 500 });
  }
}
