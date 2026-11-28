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
