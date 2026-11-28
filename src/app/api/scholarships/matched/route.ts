import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  calculateMatchScore,
  type StudentInput,
  type ScholarshipInput,
  type IncomeTier,
} from "@/lib/match-engine";

function normalizeIncomeTier(tier?: string | null): IncomeTier {
  if (!tier) return "LOW";
  const upper = tier.toUpperCase();
  if (upper.includes("HIGH")) return "HIGH";
  if (upper.includes("MID")) return "MIDDLE";
  return "LOW";
}

function normalizeRequiredIncome(tier?: string | null): IncomeTier | "ANY" {
  if (!tier) return "ANY";
  const upper = tier.toUpperCase();
  if (upper.includes("LOW")) return "LOW";
  if (upper.includes("MID")) return "MIDDLE";
  if (upper.includes("HIGH")) return "HIGH";
  return "ANY";
}

// GET /api/scholarships/matched - Return only PUBLISHED, non-expired scholarships scored by match-engine
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const filterExpired = searchParams.get("includeExpired") !== "true";

    const now = new Date();

    // 1. Fetch student's profile and existing direct applications if authenticated
    let studentProfile = null;
    const applicationByScholarship = new Map<string, { id: string; status: string }>();
    if (user) {
      const [profileRow, userApps] = await Promise.all([
        prisma.studentProfile.findUnique({
          where: { userId: user.id },
        }),
        user.role === "STUDENT"
          ? prisma.application.findMany({
              where: { studentId: user.id },
              select: { id: true, scholarshipId: true, status: true },
            })
          : Promise.resolve([]),
      ]);
      studentProfile = profileRow;
      for (const app of userApps) {
        applicationByScholarship.set(app.scholarshipId, {
          id: app.id,
          status: app.status,
        });
      }
    }

    // 2. Fetch ONLY PUBLISHED, non-archived scholarships
    const publishedScholarships = await prisma.scholarship.findMany({
      where: {
        status: "PUBLISHED",
        isArchived: false,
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

    const parseList = (val: unknown): string[] =>
      Array.isArray(val)
        ? val.filter((v): v is string => typeof v === "string")
        : [];

    // If user has not filled out profile or is not logged in
    if (!studentProfile) {
      return NextResponse.json({
        hasProfile: false,
        profile: null,
        totalPublished: publishedScholarships.length,
        matchedCount: publishedScholarships.length,
        scholarships: publishedScholarships.map((s) => ({
          ...s,
          requiredDocuments: parseList(s.requiredDocuments),
          customQuestions: parseList(s.customQuestions),
          myApplication: applicationByScholarship.get(s.id) ?? null,
          sourceUrl: s.sourceUrl || s.criteria?.sourceUrl || null,
          isMatched: true,
          matchScore: 100,
        })),
      });
    }

    // 3. Format student data for match engine
    const studentInput: StudentInput = {
      id: studentProfile.id,
      gwa: studentProfile.gwa ?? 2.0,
      degreeProgram: studentProfile.program || "",
      residency: studentProfile.city || "",
      incomeTier: normalizeIncomeTier(studentProfile.incomeBracket),
    };

    // 4. Run calculateMatchScore for every fetched scholarship
    const scoredScholarships = publishedScholarships.map((s) => {
      const criteria = s.criteria;
      const targetPrograms = criteria?.targetProgram
        ? criteria.targetProgram.split(",").map((p) => p.trim())
        : "Any";

      const scholarshipInput: ScholarshipInput = {
        id: s.id,
        title: s.title,
        provider: s.provider,
        deadline: s.deadlineDate,
        requiredGwa: criteria?.minGwa ?? null,
        requiredDegree: targetPrograms,
        requiredResidency: criteria?.targetCity || "Any",
        requiredIncome: normalizeRequiredIncome(criteria?.maxIncomeBracket),
        status: "PUBLISHED",
        aiConfidenceScore: s.aiConfidenceScore,
        sourceUrl: s.sourceUrl || criteria?.sourceUrl || null,
      };

      const matchScore = calculateMatchScore(studentInput, scholarshipInput);
      const isMatched = matchScore > 0;

      return {
        ...s,
        requiredDocuments: parseList(s.requiredDocuments),
        customQuestions: parseList(s.customQuestions),
        myApplication: applicationByScholarship.get(s.id) ?? null,
        sourceUrl: scholarshipInput.sourceUrl,
        isMatched,
        matchScore,
      };
    });

    // 5. Sort so highest match percentages appear at the top
    scoredScholarships.sort((a, b) => b.matchScore - a.matchScore);

    const matchedOnly = scoredScholarships.filter((s) => s.isMatched);

    return NextResponse.json({
      hasProfile: true,
      profile: studentProfile,
      totalPublished: publishedScholarships.length,
      matchedCount: matchedOnly.length,
      scholarships: scoredScholarships,
    });
  } catch (error) {
    console.error("Match scholarships error:", error);
    return NextResponse.json(
      { error: "Failed to match scholarships" },
      { status: 500 }
    );
  }
}
