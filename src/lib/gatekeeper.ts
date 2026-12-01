import {
  calculateMatchScore,
  type IncomeTier,
  type ScholarshipInput,
  type StudentInput,
} from "./match-engine";

export interface StudentProfileSnapshot {
  gwa: number | null;
  university: string | null;
  program: string | null;
  city: string | null;
  incomeBracket: string | null;
}

export interface CriteriaSnapshot {
  minGwa: number | null;
  targetUniversity: string | null;
  targetProgram: string | null;
  targetCity: string | null;
  maxIncomeBracket: string | null;
}

export interface DocumentLinkItem {
  label: string;
  url: string;
  storageKey?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  source?: "UPLOAD" | "LINK";
}

export interface QuestionAnswerItem {
  question: string;
  answer: string;
}

export interface GatekeeperEvaluation {
  matchScoreSnapshot: number;
  passedHardGates: boolean;
  gateFailureReasons: string[];
  scoreBreakdownJson: {
    hybridScore: number;
    studentGwa: number | null;
    studentIncomeTier: IncomeTier;
    studentProgram: string | null;
    studentCity: string | null;
    studentUniversity: string | null;
    requiredGwa: number | null;
    requiredIncome: IncomeTier | "ANY";
    requiredProgram: string | null;
    requiredCity: string | null;
    requiredUniversity: string | null;
  };
}

export const APPLICATION_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "NEEDS_REVISION",
  "SHORTLISTED",
  "ACCEPTED",
  "REJECTED",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export function normalizeIncomeTier(tier?: string | null): IncomeTier {
  if (!tier) return "LOW";
  const upper = tier.toUpperCase();
  if (upper.includes("HIGH")) return "HIGH";
  if (upper.includes("MID")) return "MIDDLE";
  return "LOW";
}

export function normalizeRequiredIncome(tier?: string | null): IncomeTier | "ANY" {
  if (!tier) return "ANY";
  const upper = tier.toUpperCase();
  if (upper.includes("LOW")) return "LOW";
  if (upper.includes("MID")) return "MIDDLE";
  if (upper.includes("HIGH")) return "HIGH";
  return "ANY";
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesFuzzyText(studentVal?: string | null, targetVal?: string | null): boolean {
  if (!targetVal || targetVal.trim() === "" || targetVal.trim().toLowerCase() === "any") {
    return true;
  }
  if (!studentVal || studentVal.trim() === "") {
    return false;
  }

  const s = normalizeText(studentVal);
  const tList = targetVal
    .split(",")
    .map((item) => normalizeText(item))
    .filter(Boolean);

  if (tList.length === 0) return true;

  const stopWords = new Set(["of", "in", "and", "the", "for", "at", "to"]);
  const sWords = s.split(" ").filter((w) => !stopWords.has(w));
  const sAcronym = sWords.map((w) => w[0]).join("");

  return tList.some((t) => {
    if (t === "any") return true;
    if (s === t || s.includes(t) || t.includes(s)) return true;

    const tWords = t.split(" ").filter((w) => !stopWords.has(w));
    const tAcronym = tWords.map((w) => w[0]).join("");

    if (sAcronym && tAcronym) {
      if (sAcronym === t || tAcronym === s || sAcronym === tAcronym) return true;
      if (sAcronym.includes(t) || tAcronym.includes(s)) return true;
    }
    return false;
  });
}

/**
 * Evaluates a student's academic profile against scholarship criteria using the
 * unmodified Hybrid Scoring formula (`calculateMatchScore`) plus granular hard-gate reasons.
 */
export function evaluateStudentForScholarship(
  profile: StudentProfileSnapshot | null,
  criteria: CriteriaSnapshot | null | undefined,
  scholarshipMeta: { id: string; title: string; provider: string }
): GatekeeperEvaluation {
  const gateFailureReasons: string[] = [];

  const studentIncomeTier = normalizeIncomeTier(profile?.incomeBracket);
  const requiredIncome = normalizeRequiredIncome(criteria?.maxIncomeBracket);
  const targetPrograms = criteria?.targetProgram
    ? criteria.targetProgram.split(",").map((p) => p.trim()).filter(Boolean)
    : "Any";

  if (criteria?.minGwa != null) {
    if (profile?.gwa == null) {
      gateFailureReasons.push(
        `Academic profile GWA missing (requires ${criteria.minGwa} or better)`
      );
    } else {
      const isScale1to5 = criteria.minGwa <= 5.0 && profile.gwa <= 5.0;
      if (isScale1to5) {
        if (profile.gwa > criteria.minGwa) {
          gateFailureReasons.push(
            `GWA ${profile.gwa.toFixed(2)} exceeds ${criteria.minGwa.toFixed(2)} cutoff`
          );
        }
      } else if (profile.gwa < criteria.minGwa) {
        gateFailureReasons.push(
          `GWA ${profile.gwa}% is below ${criteria.minGwa}% cutoff`
        );
      }
    }
  }

  if (
    criteria?.targetProgram &&
    criteria.targetProgram.trim().toLowerCase() !== "any" &&
    !matchesFuzzyText(profile?.program, criteria.targetProgram)
  ) {
    gateFailureReasons.push(
      `Major "${profile?.program || "Not set"}" does not match ${criteria.targetProgram}`
    );
  }

  if (
    criteria?.targetCity &&
    criteria.targetCity.trim().toLowerCase() !== "any" &&
    !matchesFuzzyText(profile?.city, criteria.targetCity)
  ) {
    gateFailureReasons.push(
      `Residency "${profile?.city || "Not set"}" does not match ${criteria.targetCity}`
    );
  }

  if (
    criteria?.targetUniversity &&
    criteria.targetUniversity.trim().toLowerCase() !== "any" &&
    !matchesFuzzyText(profile?.university, criteria.targetUniversity)
  ) {
    gateFailureReasons.push(
      `School "${profile?.university || "Not set"}" does not match ${criteria.targetUniversity}`
    );
  }

  if (requiredIncome === "LOW" && studentIncomeTier === "HIGH") {
    gateFailureReasons.push("Income bracket HIGH exceeds LOW-income gate");
  }

  const studentInput: StudentInput = {
    gwa: profile?.gwa ?? 3.0,
    degreeProgram: profile?.program || "",
    residency: profile?.city || "",
    incomeTier: studentIncomeTier,
  };

  const scholarshipInput: ScholarshipInput = {
    id: scholarshipMeta.id,
    title: scholarshipMeta.title,
    provider: scholarshipMeta.provider,
    requiredGwa: criteria?.minGwa ?? null,
    requiredDegree: targetPrograms,
    requiredResidency: criteria?.targetCity || "Any",
    requiredIncome,
  };

  const rawHybridScore = calculateMatchScore(studentInput, scholarshipInput);
  const passedHardGates = gateFailureReasons.length === 0;
  const matchScoreSnapshot = passedHardGates ? rawHybridScore : 0;

  return {
    matchScoreSnapshot,
    passedHardGates,
    gateFailureReasons,
    scoreBreakdownJson: {
      hybridScore: matchScoreSnapshot,
      studentGwa: profile?.gwa ?? null,
      studentIncomeTier,
      studentProgram: profile?.program ?? null,
      studentCity: profile?.city ?? null,
      studentUniversity: profile?.university ?? null,
      requiredGwa: criteria?.minGwa ?? null,
      requiredIncome,
      requiredProgram: criteria?.targetProgram ?? null,
      requiredCity: criteria?.targetCity ?? null,
      requiredUniversity: criteria?.targetUniversity ?? null,
    },
  };
}

export function isValidHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isInternalApplicationFileUrl(raw: string): boolean {
  return /^\/api\/files\/applications\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(
    raw.trim()
  );
}

export function isValidDocumentUrl(raw: string): boolean {
  return isValidHttpsUrl(raw) || isInternalApplicationFileUrl(raw);
}

export function parseJsonStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean);
      }
    } catch {
      return [];
    }
  }
  return [];
}

export function isActiveAnnualPartner(user: {
  providerTier?: string | null;
  annualExpiresAt?: Date | string | null;
}): boolean {
  if (user.providerTier !== "ANNUAL") return false;
  if (!user.annualExpiresAt) return true;
  const expires = new Date(user.annualExpiresAt);
  return !Number.isNaN(expires.getTime()) && expires.getTime() > Date.now();
}
