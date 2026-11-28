/**
 * scraper.ts
 * Phase 2 — Cheerio-based HTML fetcher and text extractor.
 *
 * Fetches a scholarship's sourceUrl and returns clean, readable plain text
 * by stripping all scripts, styles, nav elements, and HTML tags.
 * This text is then fed to the Gemini AI extractor.
 */

import * as cheerio from "cheerio";

/**
 * Fetches HTML from the given URL and extracts readable plain text.
 * - Removes <script>, <style>, <nav>, <footer>, <header>, and <noscript> nodes.
 * - Collapses excess whitespace and blank lines.
 *
 * @param url - The public URL of the scholarship page.
 * @returns Cleaned plain text, capped at 15,000 characters for the LLM context.
 * @throws Error if the fetch fails or returns a non-OK status.
 */
export async function fetchAndExtractText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      // Polite user agent so scholarship sites don't block automated requests
      "User-Agent":
        "Mozilla/5.0 (compatible; IskolarHubBot/1.0; +https://iskolarhub.vercel.app)",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    // 15-second timeout via AbortSignal
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch ${url}: HTTP ${response.status} ${response.statusText}`
    );
  }

  const html = await response.text();
  const $ = cheerio.load(html);

  // ── Strip non-content elements ────────────────────────────────────────────
  $("script, style, noscript, nav, footer, header, aside, iframe").remove();

  // ── Extract and clean text ────────────────────────────────────────────────
  const rawText = $("body").text();

  const cleanedText = rawText
    // Collapse multiple spaces / tabs into a single space
    .replace(/[ \t]+/g, " ")
    // Collapse 3+ consecutive newlines into 2
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Cap at 15,000 characters to stay within a safe LLM context window
  return cleanedText.slice(0, 15_000);
}
