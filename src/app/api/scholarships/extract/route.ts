import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { getCurrentUser } from "@/lib/auth";

const EXTRACTION_PROMPT = (sourceUrl: string, rawText: string) =>
  `You are a strict data-extraction parser. Extract ONLY facts that are explicitly written in the Source URL, Post Text, or Poster Image.
NEVER guess, infer, assume, or invent default values. If a field is not explicitly written in the input, you MUST return null (or [] for requiredDocuments).

Return ONLY valid JSON with these exact keys:
{
  "title": string,
  "provider": string,
  "description": string,
  "requiredDocuments": string[],
  "awardAmount": string | null,
  "deadlineDate": "YYYY-MM-DD" | null,
  "applicationLink": string | null,
  "minGwa": number | null,
  "maxIncomeBracket": "LOW" | "MIDDLE" | "HIGH" | null,
  "targetCity": string | null,
  "targetUniversity": string | null,
  "targetProgram": string | null,
  "confidenceScore": number
}

STRICT FIELD RULES:
1. applicationLink: Return null UNLESS a complete, real application URL (http/https) is explicitly visible in the Post Text or Poster Image. Many scholarships require in-person submission at a Scholarship Office—if no URL is written, return null. NEVER return a Facebook, Instagram, or TikTok URL (${sourceUrl}).
2. minGwa: Return null UNLESS an explicit GWA or grade requirement number is literally stated.
3. awardAmount: Return null UNLESS an explicit peso amount, allowance, or tuition benefit is literally stated. NEVER put slot counts here.
4. maxIncomeBracket: Return null UNLESS an explicit income ceiling or indigency requirement is stated. If "Certificate of Indigency" or "indigent" is explicitly required, set "LOW". Otherwise return null.
5. description: Brief factual summary of the program, eligible campuses/courses, and slot counts ONLY. Do NOT list required documents here.
6. requiredDocuments: Exact list of required documents/forms explicitly stated. Return [] if none are listed.
7. targetCity / targetUniversity / targetProgram: Return null unless explicitly named.

Source URL: ${sourceUrl || "None"}
Post Text: ${rawText || "None (read from attached image only)"}`;

const PLACEHOLDER_URL_PATTERN =
  /samplelink|example\.com|your-?link|placeholder|forms\.gle\/xxx|tinyurl\.com\/xxx/i;
const SOCIAL_URL_PATTERN =
  /facebook\.com|fb\.watch|instagram\.com|tiktok\.com/i;

function cleanString(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!trimmed || /^(null|none|n\/a|not specified|unknown|undefined)$/i.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function normalizeExtracted(
  raw: Record<string, unknown>,
  rawText: string,
  hasImage: boolean
) {
  const appLink = cleanString(raw.applicationLink) || "";
  const isValidExternalUrl =
    /^https?:\/\/[^\s]+\.[^\s]+/i.test(appLink) &&
    !SOCIAL_URL_PATTERN.test(appLink) &&
    !PLACEHOLDER_URL_PATTERN.test(appLink);

  const linkGrounded =
    isValidExternalUrl &&
    (hasImage || rawText.toLowerCase().includes(appLink.toLowerCase()));

  const income = (cleanString(raw.maxIncomeBracket) || "").toUpperCase();
  const normalizedIncome = ["LOW", "MIDDLE", "HIGH"].includes(income) ? income : null;

  const rawAward = cleanString(raw.awardAmount);
  const cleanAward =
    rawAward && !/\b\d+\s*slots?\b/i.test(rawAward) ? rawAward : null;

  let cleanGwa: number | null =
    typeof raw.minGwa === "number" && raw.minGwa > 0 ? raw.minGwa : null;
  if (cleanGwa !== null && !hasImage && rawText.trim()) {
    const gwaStr = String(cleanGwa);
    if (!rawText.includes(gwaStr) && !/\bgwa\b|\bgrade\b|\baverage\b/i.test(rawText)) {
      cleanGwa = null;
    }
  }

  const docs = Array.isArray(raw.requiredDocuments)
    ? raw.requiredDocuments.map((d) => cleanString(d)).filter((d): d is string => Boolean(d))
    : [];

  const rawDeadline = cleanString(raw.deadlineDate);

  return {
    title: cleanString(raw.title) || "",
    provider: cleanString(raw.provider) || "",
    description: cleanString(raw.description) || "",
    requiredDocuments: docs,
    awardAmount: cleanAward,
    deadlineDate:
      rawDeadline && /^\d{4}-\d{2}-\d{2}/.test(rawDeadline)
        ? rawDeadline.slice(0, 10)
        : null,
    applicationLink: linkGrounded ? appLink : null,
    minGwa: cleanGwa,
    maxIncomeBracket: normalizedIncome,
    targetCity: cleanString(raw.targetCity),
    targetUniversity: cleanString(raw.targetUniversity),
    targetProgram: cleanString(raw.targetProgram),
    confidenceScore: typeof raw.confidenceScore === "number" ? raw.confidenceScore : 85,
  };
}

function parseJsonLoose(text: string): Record<string, unknown> {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  return JSON.parse(cleaned);
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please log in again to continue." }, { status: 401 });
    }

    const { rawText = "", sourceUrl = "", imageBase64, mimeType } = await req.json();
    const hasImage = Boolean(
      imageBase64 && typeof mimeType === "string" && mimeType.startsWith("image/")
    );

    if (!rawText.trim() && !hasImage) {
      const isFbUrl = /facebook\.com|fb\.watch/i.test(sourceUrl);
      return NextResponse.json(
        {
          error: isFbUrl
            ? "Facebook links can't be read directly—please upload a flyer screenshot or paste the post caption."
            : "Please upload a poster image or paste the announcement text first.",
        },
        { status: 400 }
      );
    }

    const prompt = EXTRACTION_PROMPT(sourceUrl, rawText);
    const unifiedBaseUrl = (
      process.env.FREELLMAPI_BASE_URL || "http://localhost:3001/v1"
    ).replace(/\/+$/, "");
    const unifiedApiKey = process.env.FREELLMAPI_API_KEY;

    if (unifiedApiKey) {
      try {
        const userContent: Array<Record<string, unknown>> = [{ type: "text", text: prompt }];
        if (hasImage) {
          userContent.push({
            type: "image_url",
            image_url: { url: `data:${mimeType};base64,${imageBase64}` },
          });
        }

        const proxyRes = await fetch(`${unifiedBaseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${unifiedApiKey}`,
          },
          signal: AbortSignal.timeout(20000),
          body: JSON.stringify({
            model: "auto",
            temperature: 0,
            messages: [{ role: "user", content: userContent }],
          }),
        });

        if (proxyRes.ok) {
          const proxyJson = await proxyRes.json();
          const contentText = proxyJson?.choices?.[0]?.message?.content || "";
          if (contentText) {
            return NextResponse.json({
              extracted: normalizeExtracted(parseJsonLoose(contentText), rawText, hasImage),
            });
          }
        }
      } catch (proxyErr) {
        console.warn("FreeLLMAPI unreachable, falling back to direct Gemini SDK:", proxyErr);
      }
    }

    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!geminiKey) {
      return NextResponse.json(
        { error: "Auto-fill service is not configured yet. Please fill in the fields manually." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey: geminiKey });
    const contents: Array<Record<string, unknown>> = [{ text: prompt }];
    if (hasImage) {
      contents.push({ inlineData: { mimeType, data: imageBase64 } });
    }

    let lastError: unknown = null;
    for (const modelName of ["gemini-3.5-flash-lite", "gemini-3.8-flash"]) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents,
          config: {
            temperature: 0,
            abortSignal: AbortSignal.timeout(15000),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                provider: { type: Type.STRING },
                description: { type: Type.STRING },
                requiredDocuments: { type: Type.ARRAY, items: { type: Type.STRING } },
                awardAmount: { type: Type.STRING },
                deadlineDate: { type: Type.STRING },
                applicationLink: { type: Type.STRING },
                minGwa: { type: Type.NUMBER },
                maxIncomeBracket: { type: Type.STRING },
                targetCity: { type: Type.STRING },
                targetUniversity: { type: Type.STRING },
                targetProgram: { type: Type.STRING },
                confidenceScore: { type: Type.INTEGER },
              },
              required: [
                "title",
                "provider",
                "description",
                "requiredDocuments",
                "confidenceScore",
              ],
            },
          },
        });
        if (response?.text) {
          return NextResponse.json({
            extracted: normalizeExtracted(JSON.parse(response.text), rawText, hasImage),
          });
        }
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError || new Error("Service temporarily busy.");
  } catch (err: unknown) {
    console.error("Scholarship AI extract error:", err);
    return NextResponse.json(
      { error: "Could not read details automatically right now. Please enter them below." },
      { status: 500 }
    );
  }
}
