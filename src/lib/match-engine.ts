/**
 * match-engine.ts
 * Phase 3 — The Hybrid Match Engine (Standalone TypeScript Utility)
 *
 * Requirements:
 * calculateMatchScore(student, scholarship) returns a percentage (0 to 100).
 *
 * 1. Knockouts (Dealbreakers):
 *    - Degree Program: if student's degree does not match requiredDegree (and requiredDegree is not 'Any'), return 0.
 *    - Residency: if student's residency does not match requiredResidency (and requiredResidency is not 'Any'), return 0.
 *    - Income Knockout: if scholarship requiredIncome is 'LOW' and student is 'HIGH', return 0.
 *    - GWA Cutoff: if student's GWA fails the scholarship requirement on the PH 1.00–5.00 scale, return 0.
 *
 * 2. Weighted Math:
 *    - GWA proximity is weighted at 60%.
 *    - Income alignment is weighted at 40%.
 */

// ─── Type Definitions ────────────────────────────────────────────────────────

export type IncomeTier = "LOW" | "MIDDLE" | "HIGH";

export interface StudentInput {
  id?: string;
  gwa: number;
  degreeProgram: string;
  residency: string;
  incomeTier: IncomeTier;
}

export interface ScholarshipInput {
  id?: string;
  title: string;
  provider: string;
  deadline?: Date | string | null;
  requiredGwa?: number | null;
  requiredDegree: string[] | string;
  requiredResidency: string;
  requiredIncome?: IncomeTier | "ANY" | null;
  status?: "PUBLISHED" | "DRAFT";
  aiConfidenceScore?: number | null;
  sourceUrl?: string | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesFuzzy(val1: string, val2: string): boolean {
  const s = normalizeText(val1);
  const t = normalizeText(val2);

  if (!t || t === "any") return true;
  if (!s) return false;
  if (s === t || s.includes(t) || t.includes(s)) return true;

  // Acronym match check (e.g. "BSCS" <-> "Bachelor of Science in Computer Science")
  const stopWords = new Set(["of", "in", "and", "the", "for", "at", "to"]);
  const sWords = s.split(" ").filter((w) => !stopWords.has(w));
  const tWords = t.split(" ").filter((w) => !stopWords.has(w));

  const sAcronym = sWords.map((w) => w[0]).join("");
  const tAcronym = tWords.map((w) => w[0]).join("");

  if (sAcronym && tAcronym) {
    if (sAcronym === t || tAcronym === s || sAcronym === tAcronym) return true;
    if (sAcronym.includes(t) || tAcronym.includes(s)) return true;
  }

  return false;
}

function checkDegreeMatch(
  studentDegree: string,
  requiredDegree: string[] | string
): boolean {
  if (!requiredDegree || requiredDegree === "Any" || requiredDegree === "ANY") {
    return true;
  }

  const list = Array.isArray(requiredDegree)
    ? requiredDegree
    : requiredDegree.split(",").map((s) => s.trim());

  if (list.length === 0) return true;

  return list.some(
    (deg) => deg.toLowerCase() === "any" || matchesFuzzy(studentDegree, deg)
  );
}

function checkResidencyMatch(
  studentResidency: string,
  requiredResidency: string
): boolean {
  if (
    !requiredResidency ||
    requiredResidency.toLowerCase() === "any"
  ) {
    return true;
  }

  const list = requiredResidency.split(",").map((s) => s.trim());
  return list.some(
    (res) => res.toLowerCase() === "any" || matchesFuzzy(studentResidency, res)
  );
}

// ─── Main Utility Function ───────────────────────────────────────────────────

/**
 * Calculates a match percentage (0 to 100) between a Student and a Scholarship.
 *
 * @param student - Student profile details (gwa, degreeProgram, residency, incomeTier).
 * @param scholarship - Strict criteria fields from scholarship.
 * @returns Integer score between 0 and 100.
 */
export function calculateMatchScore(
  student: StudentInput,
  scholarship: ScholarshipInput
): number {
  // ── 1. KNOCKOUTS (Dealbreakers) ──────────────────────────────────────────

  // Knockout A: Degree Program
  if (!checkDegreeMatch(student.degreeProgram, scholarship.requiredDegree)) {
    return 0;
  }

  // Knockout B: Residency
  if (!checkResidencyMatch(student.residency, scholarship.requiredResidency)) {
    return 0;
  }

  // Knockout C: Income Knockout (If requiredIncome is LOW and student is HIGH -> 0)
  const reqIncomeUpper = scholarship.requiredIncome
    ? scholarship.requiredIncome.toUpperCase()
    : "ANY";

  if (reqIncomeUpper === "LOW" && student.incomeTier === "HIGH") {
    return 0;
  }

  // Knockout D: GWA Threshold on Philippine 1.00 - 5.00 grading scale
  if (scholarship.requiredGwa != null) {
    const isScale1to5 = scholarship.requiredGwa <= 5.0 && student.gwa <= 5.0;
    if (isScale1to5) {
      // 1.00 is highest honor; any student GWA higher than required fails cutoff
      if (student.gwa > scholarship.requiredGwa) {
        return 0;
      }
    } else {
      // Percentage fallback (e.g. 85%)
      if (student.gwa < scholarship.requiredGwa) {
        return 0;
      }
    }
  }

  // ── 2. WEIGHTED COMPATIBILITY MATH ───────────────────────────────────────
  // GWA proximity: 60% weight
  // Income alignment: 40% weight

  // ── A. GWA Proximity (0 to 100, weighted 60%)
  let gwaScore = 100;

  if (scholarship.requiredGwa != null) {
    const isScale1to5 = scholarship.requiredGwa <= 5.0 && student.gwa <= 5.0;

    if (isScale1to5) {
      const cutoff = scholarship.requiredGwa;
      if (cutoff <= 1.0) {
        gwaScore = student.gwa <= 1.0 ? 100 : 70;
      } else {
        // Linear interpolation from cutoff (70 pts baseline) to 1.00 (100 pts)
        const proximity = (cutoff - student.gwa) / (cutoff - 1.0);
        const clamped = Math.max(0, Math.min(1, proximity));
        gwaScore = 70 + clamped * 30;
      }
    } else {
      // Percentage system (cutoff to 100%)
      const cutoff = scholarship.requiredGwa;
      const proximity = (student.gwa - cutoff) / (100 - cutoff);
      const clamped = Math.max(0, Math.min(1, proximity));
      gwaScore = 70 + clamped * 30;
    }
  } else {
    // Open GWA: merit evaluated on distance to 1.00
    if (student.gwa <= 5.0) {
      const merit = (5.0 - student.gwa) / 4.0;
      gwaScore = 50 + Math.max(0, Math.min(1, merit)) * 50;
    } else {
      gwaScore = Math.max(50, Math.min(100, student.gwa));
    }
  }

  // ── B. Income Tier Alignment (0 to 100, weighted 40%)
  let incomeScore = 100;

  switch (reqIncomeUpper) {
    case "LOW":
      // Student is LOW (100 pts) or MIDDLE (80 pts); HIGH was already knocked out
      incomeScore = student.incomeTier === "LOW" ? 100 : 80;
      break;

    case "MIDDLE":
      // Scholarship targets up to middle-class
      if (student.incomeTier === "LOW") incomeScore = 100;
      else if (student.incomeTier === "MIDDLE") incomeScore = 90;
      else incomeScore = 65;
      break;

    case "HIGH":
      // Merit-based aid prioritizing all students with slight skew to need
      if (student.incomeTier === "LOW") incomeScore = 100;
      else if (student.incomeTier === "MIDDLE") incomeScore = 90;
      else incomeScore = 80;
      break;

    case "ANY":
    default:
      if (student.incomeTier === "LOW") incomeScore = 100;
      else if (student.incomeTier === "MIDDLE") incomeScore = 85;
      else incomeScore = 75;
      break;
  }

  // Final Weighted Score (0 - 100)
  const finalScore = Math.round(gwaScore * 0.6 + incomeScore * 0.4);
  return Math.max(0, Math.min(100, finalScore));
}
