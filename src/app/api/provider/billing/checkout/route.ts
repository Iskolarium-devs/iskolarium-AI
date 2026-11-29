import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const PLAN_CONFIG = {
  CAMPAIGN_PASS: {
    name: "Iskolarium Direct-Apply Campaign Pass",
    description:
      "Unlock Direct In-App Applications, Automatic Applicant Screening scoring, and Scholar GC auto-enrollment for 1 scholarship.",
    amountCentavos: 350000,
  },
  ANNUAL_PARTNER: {
    name: "Iskolarium Annual Partner Subscription",
    description:
      "Unlimited Direct In-App Applications, Automatic Applicant Screening, CSV exports, and Official Scholar GCs for 365 days.",
    amountCentavos: 1500000,
  },
} as const;

type PlanType = keyof typeof PLAN_CONFIG;

function resolveAppOrigin(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const originHeader = req.headers.get("origin")?.trim();
  if (originHeader) return originHeader.replace(/\/+$/, "");

  try {
    return new URL(req.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

// POST /api/provider/billing/checkout
export async function POST(req: Request) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "PROVIDER") {
      return NextResponse.json(
        { error: "Provider account required." },
        { status: 403 }
      );
    }

    const provider = await prisma.userAccount.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        email: true,
        name: true,
        organizationName: true,
        verificationStatus: true,
      },
    });

    if (!provider || provider.verificationStatus !== "VERIFIED") {
      return NextResponse.json(
        { error: "Only VERIFIED providers can purchase billing plans." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const planType =
      typeof body?.planType === "string"
        ? (body.planType.trim().toUpperCase() as PlanType)
        : null;
    const targetScholarshipId =
      typeof body?.targetScholarshipId === "string" && body.targetScholarshipId.trim()
        ? body.targetScholarshipId.trim()
        : undefined;

    if (!planType || !(planType in PLAN_CONFIG)) {
      return NextResponse.json(
        { error: 'planType must be "CAMPAIGN_PASS" or "ANNUAL_PARTNER".' },
        { status: 400 }
      );
    }

    if (targetScholarshipId) {
      const targetScholarship = await prisma.scholarship.findUnique({
        where: { id: targetScholarshipId },
        select: { id: true, providerUserId: true },
      });
      if (!targetScholarship || targetScholarship.providerUserId !== provider.id) {
        return NextResponse.json(
          { error: "Target scholarship not found or not owned by your account." },
          { status: 404 }
        );
      }
    }

    const secretKey = process.env.PAYMONGO_SECRET_KEY?.trim();
    if (!secretKey) {
      return NextResponse.json(
        {
          error:
            "PayMongo checkout is not configured yet (PAYMONGO_SECRET_KEY missing). Ask an administrator to configure PayMongo or grant credits manually.",
        },
        { status: 503 }
      );
    }

    const plan = PLAN_CONFIG[planType];
    const origin = resolveAppOrigin(req);
    const successUrl = `${origin}/provider?billing=success`;
    const cancelUrl = `${origin}/provider?billing=cancelled`;

    const metadata: Record<string, string> = {
      providerId: provider.id,
      planType,
    };
    if (targetScholarshipId) {
      metadata.targetScholarshipId = targetScholarshipId;
    }

    const authToken = Buffer.from(`${secretKey}:`).toString("base64");
    const paymongoRes = await fetch("https://api.paymongo.com/v1/checkout_sessions", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        data: {
          attributes: {
            billing: {
              name: provider.organizationName || provider.name,
              email: provider.email,
            },
            send_email_receipt: true,
            show_description: true,
            show_line_items: true,
            description: plan.description,
            line_items: [
              {
                currency: "PHP",
                amount: plan.amountCentavos,
                description: plan.description,
                name: plan.name,
                quantity: 1,
              },
            ],
            payment_method_types: ["gcash", "paymaya", "qrph", "card"],
            metadata,
            success_url: successUrl,
            cancel_url: cancelUrl,
          },
        },
      }),
    });

    const paymongoJson = await paymongoRes.json().catch(() => null);
    if (!paymongoRes.ok || !paymongoJson?.data?.id || !paymongoJson?.data?.attributes?.checkout_url) {
      const apiErrMsg =
        paymongoJson?.errors?.[0]?.detail ||
        paymongoJson?.errors?.[0]?.code ||
        "Failed to initialize PayMongo checkout session.";
      return NextResponse.json({ error: apiErrMsg }, { status: 502 });
    }

    const sessionId = String(paymongoJson.data.id);
    const checkoutUrl = String(paymongoJson.data.attributes.checkout_url);

    await prisma.providerPayment.create({
      data: {
        providerId: provider.id,
        paymongoSessionId: sessionId,
        planType,
        amountCentavos: plan.amountCentavos,
        status: "PENDING",
        targetScholarshipId: targetScholarshipId ?? null,
      },
    });

    return NextResponse.json({ checkoutUrl, sessionId });
  } catch (error) {
    console.error("PayMongo checkout creation error:", error);
    return NextResponse.json(
      { error: "Failed to create PayMongo checkout session." },
      { status: 500 }
    );
  }
}
