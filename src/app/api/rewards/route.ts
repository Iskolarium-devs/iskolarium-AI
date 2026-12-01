import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { REWARDS_CATALOG } from "@/lib/rewards";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [account, transactions, redemptions] = await Promise.all([
      prisma.userAccount.findUnique({
        where: { id: user.id },
        select: {
          scoutPoints: true,
          activeBadge: true,
          hasEarlyAlerts: true,
          pinCredits: true,
        },
      }),
      prisma.pointTransaction.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.rewardRedemption.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      catalog: REWARDS_CATALOG,
      balance: account?.scoutPoints ?? 0,
      activeBadge: account?.activeBadge ?? null,
      hasEarlyAlerts: account?.hasEarlyAlerts ?? false,
      pinCredits: account?.pinCredits ?? 0,
      transactions,
      redemptions,
    });
  } catch (error) {
    console.error("Load rewards error:", error);
    return NextResponse.json({ error: "Failed to load rewards" }, { status: 500 });
  }
}
