import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function verifyPaymongoSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  livemode: boolean
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = new Map<string, string>();
  for (const segment of signatureHeader.split(",")) {
    const eqIndex = segment.indexOf("=");
    if (eqIndex > 0) {
      const key = segment.slice(0, eqIndex).trim();
      const val = segment.slice(eqIndex + 1).trim();
      parts.set(key, val);
    }
  }

  const timestamp = parts.get("t");
  const candidateSig = livemode ? parts.get("li") : parts.get("te") || parts.get("li");
  if (!timestamp || !candidateSig) return false;

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedHex = crypto
    .createHmac("sha256", webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const candidateBuf = Buffer.from(candidateSig, "utf8");
  if (expectedBuf.length !== candidateBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

// POST /api/webhooks/paymongo
export async function POST(req: Request) {
  try {
    const webhookSecret = process.env.PAYMONGO_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return NextResponse.json(
        { error: "PayMongo webhook secret is not configured." },
        { status: 503 }
      );
    }

    const rawBody = await req.text();
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const eventData = (payload?.data ?? {}) as {
      id?: string;
      attributes?: {
        type?: string;
        livemode?: boolean;
        data?: {
          id?: string;
          attributes?: {
            metadata?: Record<string, string>;
          };
        };
      };
    };

    const livemode = Boolean(eventData?.attributes?.livemode);
    const sigHeader = req.headers.get("paymongo-signature");
    const isValidSig = verifyPaymongoSignature(
      rawBody,
      sigHeader,
      webhookSecret,
      livemode
    );

    if (!isValidSig) {
      return NextResponse.json(
        { error: "Invalid PayMongo webhook signature." },
        { status: 401 }
      );
    }

    const eventType = eventData?.attributes?.type;
    if (eventType !== "checkout_session.payment.paid") {
      return NextResponse.json({ received: true, ignored: eventType ?? "unknown" });
    }

    const sessionId = eventData?.attributes?.data?.id;
    if (!sessionId) {
      return NextResponse.json({ error: "Missing checkout session ID." }, { status: 400 });
    }

    const payment = await prisma.providerPayment.findUnique({
      where: { paymongoSessionId: sessionId },
    });

    if (!payment) {
      return NextResponse.json({ received: true, status: "untracked_session" });
    }

    // Idempotent guard: already processed
    if (payment.status === "PAID") {
      return NextResponse.json({ received: true, idempotent: true });
    }

    await prisma.$transaction(async (tx) => {
      // Conditional atomic mark-paid prevents double credit on concurrent deliveries
      const marked = await tx.providerPayment.updateMany({
        where: {
          id: payment.id,
          status: { not: "PAID" },
        },
        data: { status: "PAID" },
      });

      if (marked.count === 0) {
        return;
      }

      if (payment.planType === "ANNUAL_PARTNER") {
        const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
        await tx.userAccount.update({
          where: { id: payment.providerId },
          data: {
            providerTier: "ANNUAL",
            annualExpiresAt: expiresAt,
          },
        });
        return;
      }

      if (payment.planType === "CAMPAIGN_PASS") {
        await tx.userAccount.update({
          where: { id: payment.providerId },
          data: {
            campaignCredits: { increment: 1 },
          },
        });

        if (payment.targetScholarshipId) {
          const target = await tx.scholarship.findUnique({
            where: { id: payment.targetScholarshipId },
            select: {
              id: true,
              providerUserId: true,
              applicationMode: true,
            },
          });

          if (
            target &&
            target.providerUserId === payment.providerId &&
            target.applicationMode === "EXTERNAL_URL"
          ) {
            await tx.scholarship.update({
              where: { id: target.id },
              data: { applicationMode: "DIRECT_IN_APP" },
            });
            await tx.userAccount.update({
              where: { id: payment.providerId },
              data: {
                campaignCredits: { decrement: 1 },
              },
            });
          }
        }
      }
    });

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("PayMongo webhook error:", error);
    return NextResponse.json(
      { error: "Failed to process PayMongo webhook." },
      { status: 500 }
    );
  }
}
