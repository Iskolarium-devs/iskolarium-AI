export interface StudentProfileData {
  gwa?: number | null;
  university?: string | null;
  program?: string | null;
  city?: string | null;
  incomeBracket?: string | null;
}

export interface MatchCriteriaData {
  minGwa?: number | null;
  targetUniversity?: string | null;
  targetProgram?: string | null;
  targetCity?: string | null;
  maxIncomeBracket?: string | null;
}

function textMatches(studentText?: string | null, targetText?: string | null): boolean {
  if (!targetText || targetText.trim() === "") return true;
  if (!studentText || studentText.trim() === "") return false;

  const s = studentText.toLowerCase().trim();
  const t = targetText.toLowerCase().trim();

  // Direct substring either way
  if (s.includes(t) || t.includes(s)) return true;

  // Acronym check (e.g. "UP" matching "University of the Philippines")
  const stopWords = new Set(["of", "the", "and", "in", "at", "for"]);
  const sWords = s.split(/\s+/).filter((w) => !stopWords.has(w));
  const tWords = t.split(/\s+/).filter((w) => !stopWords.has(w));

  const sAcronym = sWords.map((w) => w[0]).join("");
  const tAcronym = tWords.map((w) => w[0]).join("");

  if (sAcronym.includes(t) || tAcronym.includes(s)) return true;

  return false;
}

/**
 * Checks whether a student's profile satisfies a scholarship's criteria.
 * Supports Philippine GWA grading system (where 1.00 is highest and 5.00/3.00 is passing),
 * as well as percentage systems (e.g. 85-100%).
 * In standard 1.00 to 5.00 grading, a "better or equal" GWA is <= the min requirement.
 * If either value > 5.0 (percentage scale), standard >= comparison is used.
 */
export function isEligible(
  profile: StudentProfileData,
  criteria: MatchCriteriaData | null | undefined
): boolean {
  if (!criteria) return true; // No restrictions

  // 1. GWA check
  if (criteria.minGwa != null) {
    if (profile.gwa == null) return false;

    const isScale1to5 = criteria.minGwa <= 5.0 && profile.gwa <= 5.0;
    if (isScale1to5) {
      // 1.0 is highest grade in PH university scale; profile.gwa must be <= criteria.minGwa
      if (profile.gwa > criteria.minGwa) return false;
    } else {
      // Percentage scale (e.g., 85% or 90%)
      if (profile.gwa < criteria.minGwa) return false;
    }
  }

  // 2. University check
  if (!textMatches(profile.university, criteria.targetUniversity)) {
    return false;
  }

  // 3. Program check
  if (!textMatches(profile.program, criteria.targetProgram)) {
    return false;
  }

  // 4. City check
  if (!textMatches(profile.city, criteria.targetCity)) {
    return false;
  }

  return true;
}

export interface EligibilityCheck {
  label: string;
  status: "met" | "unmet" | "missing";
  required: string;
  yours: string;
}

const INCOME_RANK: Record<string, number> = {
  LOW: 1,
  MIDDLE: 2,
  HIGH: 3,
};

export function evaluateEligibilityDetails(
  profile: StudentProfileData | null | undefined,
  criteria: MatchCriteriaData | null | undefined
): EligibilityCheck[] {
  if (!criteria) return [];
  const checks: EligibilityCheck[] = [];

  // 1. GWA Cutoff
  if (criteria.minGwa != null) {
    const req = criteria.minGwa <= 5.0 ? `≤ ${criteria.minGwa.toFixed(2)}` : `≥ ${criteria.minGwa}%`;
    if (profile?.gwa == null) {
      checks.push({ label: "GWA Cutoff", status: "missing", required: req, yours: "Not set" });
    } else {
      const isScale1to5 = criteria.minGwa <= 5.0 && profile.gwa <= 5.0;
      const met = isScale1to5 ? profile.gwa <= criteria.minGwa : profile.gwa >= criteria.minGwa;
      checks.push({
        label: "GWA Cutoff",
        status: met ? "met" : "unmet",
        required: req,
        yours: isScale1to5 ? profile.gwa.toFixed(2) : `${profile.gwa}%`,
      });
    }
  }

  // 2. Income Tier
  if (criteria.maxIncomeBracket && criteria.maxIncomeBracket.toUpperCase() !== "ANY") {
    const reqUpper = criteria.maxIncomeBracket.toUpperCase();
    const stuUpper = profile?.incomeBracket?.toUpperCase() ?? "";
    if (!stuUpper) {
      checks.push({ label: "Income Tier", status: "missing", required: `${reqUpper} or lower`, yours: "Not set" });
    } else {
      const met = (INCOME_RANK[stuUpper] ?? 99) <= (INCOME_RANK[reqUpper] ?? 99);
      checks.push({
        label: "Income Tier",
        status: met ? "met" : "unmet",
        required: reqUpper === "LOW" ? "LOW" : `${reqUpper} or lower`,
        yours: stuUpper,
      });
    }
  }

  // 3. Residency / City
  if (criteria.targetCity && criteria.targetCity.toLowerCase() !== "any") {
    if (!profile?.city) {
      checks.push({ label: "Residency", status: "missing", required: criteria.targetCity, yours: "Not set" });
    } else {
      const list = criteria.targetCity.split(",").map((c) => c.trim());
      const met = list.some((c) => c.toLowerCase() === "any" || textMatches(profile.city, c));
      checks.push({
        label: "Residency",
        status: met ? "met" : "unmet",
        required: criteria.targetCity,
        yours: profile.city,
      });
    }
  }

  // 4. Degree Program / Major
  if (criteria.targetProgram && criteria.targetProgram.toLowerCase() !== "any") {
    if (!profile?.program) {
      checks.push({ label: "Degree / Major", status: "missing", required: criteria.targetProgram, yours: "Not set" });
    } else {
      const list = criteria.targetProgram.split(",").map((p) => p.trim());
      const met = list.some((p) => p.toLowerCase() === "any" || textMatches(profile.program, p));
      checks.push({
        label: "Degree / Major",
        status: met ? "met" : "unmet",
        required: criteria.targetProgram,
        yours: profile.program,
      });
    }
  }

  // 5. University / School
  if (criteria.targetUniversity && criteria.targetUniversity.toLowerCase() !== "any") {
    if (!profile?.university) {
      checks.push({ label: "School", status: "missing", required: criteria.targetUniversity, yours: "Not set" });
    } else {
      const list = criteria.targetUniversity.split(",").map((u) => u.trim());
      const met = list.some((u) => u.toLowerCase() === "any" || textMatches(profile.university, u));
      checks.push({
        label: "School",
        status: met ? "met" : "unmet",
        required: criteria.targetUniversity,
        yours: profile.university,
      });
    }
  }

  return checks;
}
