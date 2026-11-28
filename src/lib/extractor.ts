/**
 * extractor.ts
 * Phase 2 — Gemini AI structured-output extractor.
 *
 * Takes raw page text from the scraper and uses the Gemini API
 * (via @google/genai interactions API) with a strict JSON Schema
 * to extract deadline, GWA requirement, and income tier.
 */

import { GoogleGenAI, Type } from "@google/genai";
import type { AiExtractionResult } from "@/lib/types/ai-features";

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  return new GoogleGenAI(apiKey ? { apiKey } : {});
}

/**
 * JSON Schema enforced by Gemini's structured output.
 * Guarantees the returned JSON always matches AiExtractionResult.
 */
const EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  description:
    "Structured fields extracted from a Philippine scholarship page.",
  properties: {
    deadline: {
      type: Type.STRING,
      description:
        "Application deadline in ISO 8601 format (YYYY-MM-DD). Return null if not found.",
      nullable: true,
    },
    requiredGwa: {
      type: Type.NUMBER,
      description:
        "Minimum GWA required on the Philippine 1.00–5.00 scale (1.00 is highest). Return null if not mentioned.",
      nullable: true,
    },
    requiredIncome: {
      type: Type.STRING,
      description:
        "Household income tier required. Must be exactly one of: 'Low', 'Middle', 'High', 'Any'. Return null if not mentioned.",
      enum: ["Low", "Middle", "High", "Any"],
      nullable: true,
    },
  },
  propertyOrdering: ["deadline", "requiredGwa", "requiredIncome"],
  required: ["deadline", "requiredGwa", "requiredIncome"],
} as const;

const SYSTEM_PROMPT = `You are a scholarship data extraction assistant for a Philippine student scholarship portal.
Your job is to read the text from a scholarship webpage and extract specific fields.

Rules:
- Extract the application DEADLINE. Output it as ISO 8601 (YYYY-MM-DD). If none found, output null.
- Extract the MINIMUM GWA on the Philippine 1.00–5.00 scale. If the page uses percentage (e.g. 85%), convert it: 85% ≈ 1.75. If none found, output null.
- Extract the INCOME tier: 'Low' (indigent/poverty), 'Middle' (average household), 'High' (no restriction by income), or 'Any' (all income levels welcome). If none found, output null.
- Do NOT guess or hallucinate. Only output what is explicitly stated on the page.
- Output ONLY valid JSON matching the schema. No explanations.`;

/**
 * Sends cleaned page text to Gemini and returns a typed AiExtractionResult.
 *
 * @param pageText - The plain text extracted from the scholarship page.
 * @param scholarshipTitle - Used in the prompt for context.
 * @returns Structured extraction result, or null values for fields not found.
 */
export async function extractScholarshipData(
  pageText: string,
  scholarshipTitle: string
): Promise<AiExtractionResult> {
  const ai = getGenAIClient();
  const interaction = await ai.interactions.create({
    model: "gemini-3.8-flash",
    system_instruction: SYSTEM_PROMPT,
    input: `Scholarship: "${scholarshipTitle}"\n\nPage content:\n${pageText}`,
    // Enforce structured JSON output — model MUST return valid JSON matching the schema
    response_format: {
      type: "object",
      json_schema: EXTRACTION_SCHEMA,
    },
    // Single-shot extraction — no history needed
    store: false,
  });

  const rawJson = interaction.output_text;
  if (!rawJson) {
    throw new Error("Gemini returned an empty response for extraction.");
  }

  const parsed = JSON.parse(rawJson) as AiExtractionResult;
  return parsed;
}
