/**
 * app/api/cron/update/route.ts
 * Phase 2 — AI Auto-Updater Cron Endpoint
 *
 * Triggered by a Vercel Cron Job (see vercel.json).
 * For each published scholarship with a sourceUrl set, it:
 *   1. Fetches and cleans the page text (Cheerio scraper)
 *   2. Runs Gemini structured-output extraction
 *   3. Updates the MatchCriteria + Scholarship deadline in the database
 *   4. Stamps lastAiUpdate with the current timestamp
 *
 * Security: protected by CRON_SECRET (Bearer token), matching the
 * reminders cron convention already in this project.
 *
 * Vercel Cron schedule (add to vercel.json):
 * {
 *   "crons": [{ "path": "/api/cron/update", "schedule": "0 2 * * *" }]
 * }
 */

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchAndExtractText } from "@/lib/scraper";
import { extractScholarshipData } from "@/lib/extractor";

// ─── Types ───────────────────────────────────────────────────────────────────

type UpdateResult = {
  scholarshipId: string;
  title: string;
  status: "updated" | "skipped" | "failed";
  reason?: string;
  extracted?: {
    deadline: string | null;
    requiredGwa: number | null;
    requiredIncome: string | null;
  };
};

// ─── Handler ─────────────────────────────────────────────────────────────────

export async function GET(req: Request) {
  // ── 1. Authorize ────────────────────────────────────────────────────────
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // ── 2. Fetch all published scholarships that have a sourceUrl ────────────
  const scholarships = await prisma.scholarship.findMany({
    where: {
      status: "PUBLISHED",
      criteria: {
        // Only process scholarships that have a sourceUrl set
        sourceUrl: { not: null },
      },
    },
    include: {
      criteria: true,
    },
  });

  if (scholarships.length === 0) {
    return NextResponse.json({
      success: true,
      message: "No scholarships with sourceUrl found.",
      processed: 0,
      results: [],
    });
  }

  const results: UpdateResult[] = [];

  // ── 3. Process each scholarship sequentially ─────────────────────────────
  //    Sequential (not parallel) to avoid rate-limiting the Gemini API
  //    and to avoid hammering scholarship websites.
  for (const scholarship of scholarships) {
    const { criteria } = scholarship;

    if (!criteria?.sourceUrl) {
      results.push({
        scholarshipId: scholarship.id,
        title: scholarship.title,
        status: "skipped",
        reason: "No sourceUrl on criteria.",
      });
      continue;
    }

    try {
      // ── 3a. Scrape the page ──────────────────────────────────────────────
      const pageText = await fetchAndExtractText(criteria.sourceUrl);

      // ── 3b. AI Extraction ────────────────────────────────────────────────
      const extracted = await extractScholarshipData(pageText, scholarship.title);

      // ── 3c. Build Prisma update payloads ─────────────────────────────────
      const criteriaUpdates: Record<string, unknown> = {
        lastAiUpdate: new Date(),
      };

      if (extracted.requiredGwa !== null) {
        criteriaUpdates.minGwa = extracted.requiredGwa;
      }

      if (extracted.requiredIncome !== null) {
        criteriaUpdates.maxIncomeBracket = extracted.requiredIncome;
      }

      // Parse deadline string into a Date if the AI found one
      const newDeadline =
        extracted.deadline ? new Date(extracted.deadline) : null;

      // ── 3d. Write to database ────────────────────────────────────────────
      await prisma.$transaction([
        // Update MatchCriteria (GWA, income, lastAiUpdate)
        prisma.matchCriteria.update({
          where: { scholarshipId: scholarship.id },
          data: criteriaUpdates,
        }),

        // Update Scholarship deadline if the AI found a new one
        ...(newDeadline
          ? [
              prisma.scholarship.update({
                where: { id: scholarship.id },
                data: { deadlineDate: newDeadline },
              }),
            ]
          : []),
      ]);

      results.push({
        scholarshipId: scholarship.id,
        title: scholarship.title,
        status: "updated",
        extracted: {
          deadline: extracted.deadline,
          requiredGwa: extracted.requiredGwa,
          requiredIncome: extracted.requiredIncome,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[cron/update] Failed for "${scholarship.title}":`, message);

      results.push({
        scholarshipId: scholarship.id,
        title: scholarship.title,
        status: "failed",
        reason: message,
      });

      // Continue to next scholarship — don't abort the whole run
      continue;
    }
  }

  // ── 4. Return summary ────────────────────────────────────────────────────
  const updated = results.filter((r) => r.status === "updated").length;
  const failed = results.filter((r) => r.status === "failed").length;
  const skipped = results.filter((r) => r.status === "skipped").length;

  return NextResponse.json({
    success: true,
    timestamp: new Date().toISOString(),
    summary: { total: scholarships.length, updated, failed, skipped },
    results,
  });
}
