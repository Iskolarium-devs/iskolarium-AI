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

function isTextMatch(studentVal?: string | null, targetVal?: string | null): "OPEN" | "MATCH" | "MISMATCH" {
  const target = (targetVal || "").toLowerCase().trim();
  if (!target || target === "any" || target === "all" || target === "nationwide") return "OPEN";
  const student = (studentVal || "").toLowerCase().trim();
  if (!student) return "OPEN";
  return student.includes(target) || target.includes(student) ? "MATCH" : "MISMATCH";
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const filterExpired = searchParams.get("includeExpired") !== "true";
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

    let studentProfile = null;
    const applicationByScholarship = new Map<string, { id: string; status: string }>();

    if (user) {
      const [profileRow, userApps] = await Promise.all([
        prisma.studentProfile.findUnique({ where: { userId: user.id } }),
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

    const publishedScholarships = await prisma.scholarship.findMany({
      where: {
        status: "PUBLISHED",
        isArchived: false,
        ...(filterExpired && {
          OR: [{ deadlineDate: null }, { deadlineDate: { gte: startOfToday } }],
        }),
      },
      include: {
        criteria: true,
        author: { select: { id: true, name: true } },
        trackers: {
          select: {
            user: {
              select: {
                studentProfile: {
                  select: { university: true, city: true, program: true },
                },
              },
            },
          },
        },
        _count: {
          select: { trackers: true, applications: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const parseList = (val: unknown): string[] =>
      Array.isArray(val) ? val.filter((v): v is string => typeof v === "string") : [];

    if (!studentProfile) {
      return NextResponse.json({
        hasProfile: false,
        profile: null,
        totalPublished: publishedScholarships.length,
        matchedCount: publishedScholarships.length,
        scholarships: publishedScholarships.map(({ trackers: _t, _count, ...s }) => ({
          ...s,
          requiredDocuments: parseList(s.requiredDocuments),
          customQuestions: parseList(s.customQuestions),
          myApplication: applicationByScholarship.get(s.id) ?? null,
          sourceUrl: s.sourceUrl || s.criteria?.sourceUrl || null,
          isMatched: true,
          matchScore: 100,
          matchReasons: _count.trackers + _count.applications > 0
            ? [`${_count.trackers + _count.applications} students tracking`]
            : ["Open opportunity"],
        })),
      });
    }

    const studentInput: StudentInput = {
      id: studentProfile.id,
      gwa: studentProfile.gwa ?? 2.0,
      degreeProgram: studentProfile.program || "",
      residency: studentProfile.city || "",
      incomeTier: normalizeIncomeTier(studentProfile.incomeBracket),
    };

    const scoredScholarships = publishedScholarships.map(({ trackers, _count, ...s }) => {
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

      const baseEligibilityScore = calculateMatchScore(studentInput, scholarshipInput);
      const uniMatch = isTextMatch(studentProfile.university, criteria?.targetUniversity);

      // Hard knockout if restricted to a different university or failed base eligibility
      if (baseEligibilityScore === 0 || uniMatch === "MISMATCH") {
        return {
          ...s,
          requiredDocuments: parseList(s.requiredDocuments),
          customQuestions: parseList(s.customQuestions),
          myApplication: applicationByScholarship.get(s.id) ?? null,
          sourceUrl: scholarshipInput.sourceUrl,
          isMatched: false,
          matchScore: 0,
          matchReasons: [],
        };
      }

      const reasons: string[] = [];

      // 1. Explicit Eligibility Reasons
      if (criteria?.minGwa && studentProfile.gwa != null) {
        reasons.push(`GWA ${studentProfile.gwa} meets ${criteria.minGwa} cutoff`);
      }
      if (uniMatch === "MATCH" && criteria?.targetUniversity) {
        reasons.push(`For ${criteria.targetUniversity}`);
      }
      if (criteria?.targetCity && isTextMatch(studentProfile.city, criteria.targetCity) === "MATCH") {
        reasons.push(`Open to ${criteria.targetCity}`);
      }

      // 2. Peer Collaborative Signal (students from same university, city, or program)
      let similarPeerCount = 0;
      const sUni = (studentProfile.university || "").toLowerCase();
      const sCity = (studentProfile.city || "").toLowerCase();
      const sProg = (studentProfile.program || "").toLowerCase();

      for (const t of trackers) {
        const p = t.user.studentProfile;
        if (!p) continue;
        const sameUni = sUni && p.university && p.university.toLowerCase().includes(sUni);
        const sameCity = sCity && p.city && p.city.toLowerCase().includes(sCity);
        const sameProg = sProg && p.program && p.program.toLowerCase().includes(sProg);
        if (sameUni || sameCity || sameProg) similarPeerCount++;
      }

      const peerBonus = similarPeerCount > 0 ? Math.min(12, 4 + similarPeerCount * 2) : 0;
      if (similarPeerCount > 0) {
        reasons.push(
          sUni
            ? `Popular with ${studentProfile.university} peers`
            : `Trending in your area`
        );
      }

      // 3. Deadline Urgency & Freshness Boost
      let urgencyBonus = 0;
      if (s.deadlineDate) {
        const daysLeft = (new Date(s.deadlineDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
        if (daysLeft >= 0 && daysLeft <= 14) {
          urgencyBonus += 6;
          reasons.push(`Closing in ${Math.max(1, Math.ceil(daysLeft))}d`);
        }
      }
      const ageDays = (now.getTime() - new Date(s.createdAt).getTime()) / (1000 * 60 * 60 * 24);
      if (ageDays <= 7) {
        urgencyBonus += 4;
        if (reasons.length < 3) reasons.push("Newly verified");
      }

      // Blend 80% base eligibility + 20% predictive signals (peer affinity, university match, urgency)
      const uniBonus = uniMatch === "MATCH" ? 6 : 0;
      const predictiveScore = Math.min(
        100,
        Math.round(baseEligibilityScore * 0.8 + peerBonus + urgencyBonus + uniBonus)
      );

      return {
        ...s,
        requiredDocuments: parseList(s.requiredDocuments),
        customQuestions: parseList(s.customQuestions),
        myApplication: applicationByScholarship.get(s.id) ?? null,
        sourceUrl: scholarshipInput.sourceUrl,
        isMatched: true,
        matchScore: predictiveScore,
        matchReasons: reasons.slice(0, 3),
      };
    });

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
    return NextResponse.json({ error: "Failed to match scholarships" }, { status: 500 });
  }
}
