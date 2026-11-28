import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { fetchAndExtractText } from "@/lib/scraper";
import { GoogleGenerativeAI, SchemaType, type ResponseSchema } from "@google/generative-ai";

// ─── Direct Google Generative AI Client ──────────────────────────────────────

function getGenAIClient(): GoogleGenerativeAI {
  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "Missing Gemini API key. Please set GEMINI_API_KEY in your environment variables."
    );
  }
  return new GoogleGenerativeAI(apiKey);
}

// ─── Strict Structured Schema ────────────────────────────────────────────────

const INGESTION_RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    title: {
      type: SchemaType.STRING,
      description: "Official title or name of the scholarship.",
    },
    provider: {
      type: SchemaType.STRING,
      description: "Organization, agency, foundation, or donor offering the scholarship.",
    },
    description: {
      type: SchemaType.STRING,
      description: "Clear 2-3 sentence overview of the scholarship opportunity and grant details.",
    },
    awardAmount: {
      type: SchemaType.STRING,
      description: "Financial coverage, stipend, or grant amount (e.g. '100% Tuition + ₱10,000/mo'). If not found, return null.",
      nullable: true,
    },
    openingDate: {
      type: SchemaType.STRING,
      description: "Application start or opening date in ISO 8601 format (YYYY-MM-DD). If not stated, return null.",
      nullable: true,
    },
    deadline: {
      type: SchemaType.STRING,
      description: "Final deadline in ISO 8601 format (YYYY-MM-DD). If rolling or not stated, return null.",
      nullable: true,
    },
    applicationLink: {
      type: SchemaType.STRING,
      description: "Direct URL to apply, register, or learn more. If none in content, return placeholder or sourceUrl.",
      nullable: true,
    },
    requiredGwa: {
      type: SchemaType.NUMBER,
      description: "Minimum required GWA on the Philippine 1.00–5.00 grading scale (1.00 is highest honor). If percentage (e.g. 85%), convert to 1.75. If no requirement, return null.",
      nullable: true,
    },
    requiredDegree: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: "List of eligible college degree programs (e.g. ['BS Computer Science', 'BSIT', 'Engineering']). If open to all courses, return ['Any'].",
    },
    requiredResidency: {
      type: SchemaType.STRING,
      description: "Province, city, or region of residency required (e.g. 'Batangas', 'Cebu'). If open to all Filipino citizens nationwide, return 'Any'.",
    },
    requiredIncome: {
      type: SchemaType.STRING,
      description: "Required household income tier. Must be exactly one of: 'LOW', 'MIDDLE', 'HIGH', or 'ANY'.",
    },
    confidenceScore: {
      type: SchemaType.INTEGER,
      description: "Confidence score from 0 to 100 based on data clarity, completeness, and legibility of deadlines and eligibility criteria.",
    },
  },
  required: [
    "title",
    "provider",
    "description",
    "requiredDegree",
    "requiredResidency",
    "requiredIncome",
    "confidenceScore",
  ],
};

const SYSTEM_INSTRUCTION = `You are an expert AI scholarship ingestion engine for a Philippine student portal.
Your job is to examine either webpage text or a flyer/screenshot (from Facebook, school bulletin, or agency announcement) and extract structured scholarship data with high accuracy.

Rules for Philippine Context:
1. GWA scale: 1.00 is highest honor, 3.00 is passing, 5.00 is failing.
2. Degree Programs: identify specific fields mentioned (STEM, Tech, Education, etc.). If general, use ["Any"].
3. Residency: identify municipality/province constraints. If open nationwide, use "Any".
4. Income Tier:
- "LOW": indigent, 4Ps beneficiary, below poverty threshold, or annual income < ₱300k.
- "MIDDLE": working-class, family income up to ₱500k-₱800k.
- "HIGH": merit-only, no poverty requirement.
- "ANY": open to all income levels.
5. Confidence Score (0 to 100):
- Rate >= 90 only if title, provider, deadline, and eligibility criteria are unambiguous and clearly stated.
- Rate < 90 if dates are vague, text is blurry/truncated, or critical criteria must be inferred.

Output ONLY valid JSON strictly matching the provided schema.`;

// ─── Resilient Model Fallback Helper ────────────────────────────────────────

// ─── Resilient Model Fallback Helper ────────────────────────────────────────

// Valid active Gemini Flash models
const FALLBACK_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3-flash",
  "gemini-2.0-flash",
];

async function generateWithFallback(genAI: GoogleGenerativeAI, contents: any): Promise<string> {
  let lastError: any = null;

  for (const modelName of FALLBACK_MODELS) {
    // Retry up to 2 times per model if hitting a temporary 503 high-demand spike
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`[AI Ingest] Attempting extraction with model: ${modelName} (Attempt ${attempt})`);
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: INGESTION_RESPONSE_SCHEMA,
          },
          systemInstruction: SYSTEM_INSTRUCTION,
        });

        const result = await model.generateContent(contents);
        const text = result.response.text();
        if (text) return text;
      } catch (error: any) {
        lastError = error;
        console.warn(`[AI Ingest] Model '${modelName}' attempt ${attempt} failed:`, error?.message || error);

        // If Google hits a 503 high-demand spike, pause 1.5s then retry the same model
        if (error?.status === 503 || error?.message?.includes("503")) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
        } else {
          // If it's a 404 or other non-retryable error, skip immediately to the next model
          break;
        }
      }
    }
  }

  throw lastError || new Error("All Gemini fallback models failed to generate content.");
}

// ─── POST /api/admin/ingest ───────────────────────────────────────────────────

export async function POST(req: Request) {
  try {
    // 1. Authenticate via Admin Secret Header (for n8n) OR browser session
    const secretHeader = req.headers.get("x-admin-secret");
    const isSecretValid = secretHeader && secretHeader === process.env.ADMIN_INGEST_SECRET;

    let user: any = null;

    if (!isSecretValid) {
      const user = await getCurrentUser();
      if (!user || user.role !== "ADMIN") {
        return NextResponse.json(
          { error: "Forbidden: Admin access required." },
          { status: 403 }
        );
      }
    }

    const body = await req.json();
    // 1. Add extractedData to the destructured variables
    const { url, imageBase64, mimeType, extractedData } = body;

    // 2. INSERT HYBRID CHECK HERE: If n8n sent the extracted data, save it and STOP.
    if (extractedData) {
      const confidence = typeof extractedData.confidenceScore === "number" ? extractedData.confidenceScore : 80;
      const finalStatus = confidence > 90 ? "PUBLISHED" : "DRAFT";
      
      const scholarship = await prisma.scholarship.create({
        data: {
          title: extractedData.title || "Untitled Ingested Scholarship",
          provider: extractedData.provider || "Unknown Provider",
          description: extractedData.description || "No description provided.",
          awardAmount: extractedData.awardAmount || null,
          deadlineDate: extractedData.deadline ? new Date(extractedData.deadline) : null,
          applicationLink: extractedData.applicationLink || url || "https://iskolarhub.vercel.app",
          status: finalStatus,
          sourceUrl: url || "Automated Facebook Scraper",
          aiConfidenceScore: confidence,
          authorId: user?.id || "bb9323f7-4650-4413-81c5-eb158b7ad947",
          criteria: {
            create: {
              minGwa: extractedData.requiredGwa != null ? Number(extractedData.requiredGwa) : null,
              targetProgram: Array.isArray(extractedData.requiredDegree) ? extractedData.requiredDegree.join(",") : extractedData.requiredDegree || "Any",
              targetCity: extractedData.requiredResidency || "Any",
              maxIncomeBracket: extractedData.requiredIncome || "ANY",
              sourceUrl: url || null,
              lastAiUpdate: new Date(),
            },
          },
        },
        include: { criteria: true },
      });
    
      // THIS RETURN IS CRITICAL! It stops the code from reaching the GoogleGenerativeAI code below.
      return NextResponse.json({ success: true, data: scholarship, message: "Saved via n8n extracted data." });
    }  

    if (!url && !imageBase64) {
      return NextResponse.json(
        { error: "Provide either a 'url' (to scrape) or 'imageBase64' (image upload)." },
        { status: 400 }
      );
    }

    const genAI = getGenAIClient();
    let extractedJsonText = "";
    let sourceReference = url || "Uploaded Announcement Flyer";

    // 2. Multimodal Execution with Automatic Fallback Chain
    if (url) {
      // Branch A: Scrape URL via Cheerio
      const cleanPageText = await fetchAndExtractText(url);
      const prompt = `Extract all scholarship details from this webpage:\n\nURL: ${url}\n\nContent:\n${cleanPageText}`;

      extractedJsonText = await generateWithFallback(genAI, prompt);
    } else if (imageBase64) {
      // Branch B: Process flyer/screenshot image
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      const imagePart = {
        inlineData: {
          data: cleanBase64,
          mimeType: mimeType || "image/jpeg",
        },
      };

      const prompt =
        "Extract all scholarship details and requirements from this announcement flyer/screenshot. Calculate the clarity confidence score.";

      extractedJsonText = await generateWithFallback(genAI, [prompt, imagePart]);
    }

    if (!extractedJsonText) {
      return NextResponse.json(
        { error: "AI model returned an empty response." },
        { status: 502 }
      );
    }

    const extracted = JSON.parse(extractedJsonText);

    // 3. Status Gate Logic: Confidence > 90 -> PUBLISHED, otherwise DRAFT
    const confidence = typeof extracted.confidenceScore === "number" ? extracted.confidenceScore : 80;
    const finalStatus = confidence > 90 ? "PUBLISHED" : "DRAFT";

    // Normalize values
    const deadlineDate = extracted.deadline ? new Date(extracted.deadline) : null;
    const degreePrograms = Array.isArray(extracted.requiredDegree)
      ? extracted.requiredDegree.join(",")
      : extracted.requiredDegree || "Any";
    const residency = extracted.requiredResidency || "Any";
    const incomeTier = extracted.requiredIncome || "ANY";

    // 4. Prisma Creation Logic
    const scholarship = await prisma.scholarship.create({
      data: {
        title: extracted.title || "Untitled Ingested Scholarship",
        provider: extracted.provider || "Unknown Provider",
        description: extracted.description || "No description provided.",
        awardAmount: extracted.awardAmount || null,
        deadlineDate: deadlineDate,
        applicationLink: extracted.applicationLink || url || "https://iskolarhub.vercel.app",
        status: finalStatus,
        sourceUrl: sourceReference,
        aiConfidenceScore: confidence,
        authorId: user?.id || "bb9323f7-4650-4413-81c5-eb158b7ad947",
        criteria: {
          create: {
            minGwa: extracted.requiredGwa != null ? Number(extracted.requiredGwa) : null,
            targetProgram: degreePrograms,
            targetCity: residency,
            maxIncomeBracket: incomeTier,
            sourceUrl: url || null,
            lastAiUpdate: new Date(),
          },
        },
      },
      include: {
        criteria: true,
      },
    });

    return NextResponse.json({
      success: true,
      message:
        finalStatus === "PUBLISHED"
          ? `Scholarship published immediately (AI Confidence: ${confidence}%).`
          : `Scholarship saved as DRAFT for review (AI Confidence: ${confidence}% <= 90%).`,
      confidenceScore: confidence,
      status: finalStatus,
      scholarship,
    });
  } catch (error) {
    console.error("[/api/admin/ingest] Ingestion failed:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}