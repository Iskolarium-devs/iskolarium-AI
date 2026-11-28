// ─── Shared Enums ────────────────────────────────────────────────────────────

/**
 * IncomeTier maps the Philippine CHED / DOST income bracket classification.
 * 'Any' means the scholarship has no income restriction.
 */
export type IncomeTier = "Low" | "Middle" | "High" | "Any";

// ─── Student Profile ─────────────────────────────────────────────────────────

/**
 * Represents the student-facing profile fields consumed by the matching engine.
 * Subset of the full Prisma `StudentProfile` row — only what the algorithm needs.
 */
export interface StudentProfile {
  id: string;
  userId: string;

  /** Philippine GWA on the 1.00–5.00 scale (1.00 = highest). */
  gwa: number;

  /** e.g. "Bachelor of Science in Computer Science" */
  degreeProgram: string;

  /**
   * Province or city the student resides in.
   * Used for regional / local scholarship matching.
   * e.g. "Cebu City", "Metro Manila", "Iloilo"
   */
  residency: string;

  /** Student's declared household income tier. Never 'Any' — students always have a concrete tier. */
  incomeTier: Exclude<IncomeTier, "Any">;
}

// ─── Scholarship Listing ─────────────────────────────────────────────────────

/**
 * Full scholarship record combining display metadata and strict algorithm fields.
 * Stored in Prisma as `Scholarship` + `MatchCriteria` (joined).
 */
export interface ScholarshipListing {
  // ── Display / metadata ──────────────────────────────────────────────────
  id: string;
  title: string;
  provider: string;
  description: string;
  awardAmount?: string;
  applicationLink: string;

  /**
   * Deadline date extracted (or confirmed) by the AI Auto-Updater.
   * Nullable until the first AI pass runs.
   */
  deadlineDate?: Date;

  // ── Algorithm requirement fields ─────────────────────────────────────────

  /**
   * Minimum acceptable GWA on the 1.00–5.00 scale.
   * e.g. 1.75 means the student must have GWA ≤ 1.75.
   * Null means no GWA restriction.
   */
  requiredGwa: number | null;

  /**
   * Accepted degree programs.
   * Pass 'Any' (string) for open-to-all scholarships.
   * e.g. ['BSCS', 'BSIT', 'BS Information Technology'] or 'Any'
   */
  requiredDegree: string[] | "Any";

  /**
   * Required province / city of residency.
   * Pass 'Any' for nationally open scholarships.
   */
  requiredResidency: string | "Any";

  /**
   * Maximum income tier eligible for this scholarship.
   * 'Any' = no income restriction.
   */
  requiredIncome: IncomeTier;

  // ── AI Auto-Updater fields ───────────────────────────────────────────────

  /**
   * Public URL the scraper fetches to find updated requirements / deadlines.
   * Required for the cron job to function.
   */
  sourceUrl: string;

  /**
   * ISO timestamp of the last successful AI extraction pass.
   * Null if the scholarship has never been auto-updated.
   */
  lastAiUpdate: Date | null;
}

// ─── AI Extraction Payload ───────────────────────────────────────────────────

/**
 * The structured JSON object the LLM returns after scraping a sourceUrl.
 * Validated against a JSON Schema before being written to the database.
 */
export interface AiExtractionResult {
  /** ISO 8601 date string, e.g. "2027-03-31" — null if not found on page. */
  deadline: string | null;
  /** GWA on 1.00–5.00 scale, or null if not mentioned. */
  requiredGwa: number | null;
  /** Income tier extracted from text, or null if not mentioned. */
  requiredIncome: IncomeTier | null;
}
