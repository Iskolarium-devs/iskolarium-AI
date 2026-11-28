/**
 * scoring.ts
 * Phase 3 — The Hybrid Scoring Algorithm (Frontend Matching Engine)
 *
 * Implements calculateMatchScore(student, scholarship):
 * 1. Hard Knockouts (Dealbreakers):
 *    - Degree Program: student's program must match one of requiredDegree (or 'Any').
 *    - Residency: student's residency must match requiredResidency (or 'Any').
 *    - Strict GWA eligibility: if student's GWA fails the minimum threshold, return 0.
 *    - Strict Income eligibility: if scholarship restricts income and student exceeds it, return 0.
 *
 * 2. Weighted Compatibility (Passing students, 0 to 100):
 *    - GWA Score (weight: 60%):
 *        * Evaluated on Philippine 1.00–5.00 grading scale (1.00 = highest/perfect).
 *        * Exceeding the required GWA (lower numerical value) awards full/bonus score.
 *        * Barely meeting the requirement yields baseline score.
 *    - Income Tier Alignment (weight: 40%):
 *        * Tiers: Low (0), Middle (1), High (2).
 *        * Higher financial need relative to scholarship ceiling yields higher priority score.
 *        * 'Any' income scholarships grant full or balanced need-based compatibility.
 */

import type {
  StudentProfile,
  ScholarshipListing,
  IncomeTier,
} from "./types/ai-features";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const INCOME_TIER_ORDER: Record<IncomeTier, number> = {
  Low: 0,
  Middle: 1,
  High: 2,
  Any: 3,
};

/**
 * Normalizes text for comparison: lowercased, trimmed, and stripped of punctuation.
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Checks whether student string matches target requirement.
 * Supports direct match, substring match, and acronym match (e.g. "BSCS" matching "Computer Science").
 */
function checkFuzzyMatch(studentVal: string, targetVal: string): boolean {
  const s = normalizeText(studentVal);
  const t = normalizeText(targetVal);

  if (!t || t === "any") return true;
  if (!s) return false;

  if (s === t || s.includes(t) || t.includes(s)) return true;

  // Acronym match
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

/**
 * Checks degree program compatibility against single value or array of requirements.
 */
function matchesDegree(
  studentDegree: string,
  requiredDegree: string[] | "Any"
): boolean {
  if (requiredDegree === "Any") return true;
  if (Array.isArray(requiredDegree)) {
    if (requiredDegree.length === 0) return true;
    return requiredDegree.some(
      (deg) => deg.toLowerCase().trim() === "any" || checkFuzzyMatch(studentDegree, deg)
    );
  }
  return checkFuzzyMatch(studentDegree, requiredDegree);
}

/**
 * Checks residency compatibility against required residency.
 */
function matchesResidency(
  studentResidency: string,
  requiredResidency: string | "Any"
): boolean {
  if (!requiredResidency || requiredResidency.toLowerCase().trim() === "any") {
    return true;
  }
  return checkFuzzyMatch(studentResidency, requiredResidency);
}

/**
 * Checks whether a student's income tier is eligible under the scholarship's max income bracket.
 */
function isIncomeEligible(
  studentIncome: Exclude<IncomeTier, "Any">,
  requiredIncome: IncomeTier
): boolean {
  if (requiredIncome === "Any") return true;
  const studentRank = INCOME_TIER_ORDER[studentIncome];
  const requiredRank = INCOME_TIER_ORDER[requiredIncome];
  // Student cannot exceed the required income ceiling
  return studentRank <= requiredRank;
}

// ─── Main Scoring Function ───────────────────────────────────────────────────

/**
 * Calculates a match score between a StudentProfile and a ScholarshipListing (0 to 100).
 *
 * @param student - Student profile details.
 * @param scholarship - Scholarship criteria and requirements.
 * @returns Integer score between 0 and 100.
 */
export function calculateMatchScore(
  student: StudentProfile,
  scholarship: ScholarshipListing
): number {
  // ── 1. Hard Knockouts (Dealbreakers) ───────────────────────────────────────

  // A. Degree Program Check
  if (!matchesDegree(student.degreeProgram, scholarship.requiredDegree)) {
    return 0;
  }

  // B. Residency Check
  if (!matchesResidency(student.residency, scholarship.requiredResidency)) {
    return 0;
  }

  // C. Hard GWA Check (In PH 1.00-5.00 scale, student.gwa must be <= requiredGwa)
  if (scholarship.requiredGwa !== null && scholarship.requiredGwa !== undefined) {
    const isScale1to5 = scholarship.requiredGwa <= 5.0 && student.gwa <= 5.0;
    if (isScale1to5) {
      if (student.gwa > scholarship.requiredGwa) return 0;
    } else {
      // Percentage scale fallback (e.g. 85%)
      if (student.gwa < scholarship.requiredGwa) return 0;
    }
  }

  // D. Hard Income Tier Knockout
  if (!isIncomeEligible(student.incomeTier, scholarship.requiredIncome)) {
    return 0;
  }

  // ── 2. Weighted Compatibility (Passing Students) ───────────────────────────
  // Weight breakdown: GWA (60%), Income Tier Alignment (40%)

  // --- A. GWA Proximity & Merit Score (0 to 100, weighted at 60%) ---
  let gwaScore = 100;

  if (scholarship.requiredGwa !== null && scholarship.requiredGwa !== undefined) {
    const isScale1to5 = scholarship.requiredGwa <= 5.0 && student.gwa <= 5.0;

    if (isScale1to5) {
      // Scale: 1.00 (highest possible) to requiredGwa (minimum passing cutoff)
      // If student has 1.00, they get 100.
      // If student exactly hits requiredGwa, they get a baseline passing score of 70.
      // Values between 1.00 and requiredGwa interpolate smoothly from 100 down to 70.
      const cutoff = scholarship.requiredGwa;
      if (cutoff <= 1.0) {
        // Cutoff is already 1.00
        gwaScore = student.gwa <= 1.0 ? 100 : 70;
      } else {
        const proximityRatio = (cutoff - student.gwa) / (cutoff - 1.0);
        // Clamp proximityRatio between 0 and 1
        const clampedRatio = Math.max(0, Math.min(1, proximityRatio));
        // 70 baseline + up to 30 bonus points for exceeding requirement
        gwaScore = 70 + clampedRatio * 30;
      }
    } else {
      // Percentage scale (e.g. cutoff = 85%, max = 100%)
      const cutoff = scholarship.requiredGwa;
      const proximityRatio = (student.gwa - cutoff) / (100 - cutoff);
      const clampedRatio = Math.max(0, Math.min(1, proximityRatio));
      gwaScore = 70 + clampedRatio * 30;
    }
  } else {
    // If no minimum GWA is required, assess merit based on distance from 1.00
    if (student.gwa <= 5.0) {
      // 1.00 -> 100, 3.00 (standard passing) -> 75, 5.00 -> 50
      const meritRatio = (5.0 - student.gwa) / 4.0;
      gwaScore = 50 + Math.max(0, Math.min(1, meritRatio)) * 50;
    } else {
      // Percentage without requirement
      gwaScore = Math.max(50, Math.min(100, student.gwa));
    }
  }

  // --- B. Income Tier Alignment Score (0 to 100, weighted at 40%) ---
  let incomeScore = 100;
  const studentRank = INCOME_TIER_ORDER[student.incomeTier];
  const requiredRank = INCOME_TIER_ORDER[scholarship.requiredIncome];

  if (scholarship.requiredIncome === "Any") {
    // Open scholarships give highest affinity to high-need students
    if (student.incomeTier === "Low") incomeScore = 100;
    else if (student.incomeTier === "Middle") incomeScore = 85;
    else incomeScore = 70;
  } else if (requiredRank === INCOME_TIER_ORDER.Low) {
    // Dedicated low-income aid: student is guaranteed Low here due to knockout
    incomeScore = 100;
  } else if (requiredRank === INCOME_TIER_ORDER.Middle) {
    // Middle-income ceiling: Low gets highest need priority (100), Middle gets standard match (90)
    incomeScore = studentRank === INCOME_TIER_ORDER.Low ? 100 : 90;
  } else {
    // High ceiling: Low (100), Middle (90), High (80)
    if (student.incomeTier === "Low") incomeScore = 100;
    else if (student.incomeTier === "Middle") incomeScore = 90;
    else incomeScore = 80;
  }

  // --- Final Weighted Score ---
  const finalScore = Math.round(gwaScore * 0.6 + incomeScore * 0.4);

  return Math.max(0, Math.min(100, finalScore));
}
