import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { REWARDS_CATALOG, RewardKey } from "@/lib/rewards";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "STUDENT") {
      return NextResponse.json({ error: "Student account required" }, { status: 403 });
    }

    const { rewardKey } = (await req.json()) as { rewardKey?: RewardKey };
    const reward = REWARDS_CATALOG.find((r) => r.key === rewardKey);
    if (!reward) {
      return NextResponse.json({ error: "Invalid reward selected" }, { status: 400 });
    }

    const account = await prisma.userAccount.findUnique({
      where: { id: user.id },
      select: {
        scoutPoints: true,
        activeBadge: true,
        hasEarlyAlerts: true,
        pinCredits: true,
      },
    });

    if (!account || account.scoutPoints < reward.cost) {
      return NextResponse.json(
        { error: `You need ${reward.cost} Scout Points to redeem ${reward.name}.` },
        { status: 400 }
      );
    }

    if (reward.key === "SMART_ALERT_BOOST" && account.hasEarlyAlerts) {
      return NextResponse.json({ error: "Early-Bird Deadline Alerts is already active!" }, { status: 400 });
    }

    if (reward.key === "BADGE_VERIFIED_SCOUT" && (account.activeBadge === "Verified Scout" || account.activeBadge === "Gold Torch")) {
      return NextResponse.json({ error: "You already unlocked this or a higher badge!" }, { status: 400 });
    }

    if (reward.key === "BADGE_GOLD_TORCH" && account.activeBadge === "Gold Torch") {
      return NextResponse.json({ error: "Gold Torch Badge is already active!" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.userAccount.update({
        where: { id: user.id },
        data: {
          scoutPoints: { decrement: reward.cost },
          ...(reward.badgeLabel ? { activeBadge: reward.badgeLabel } : {}),
          ...(reward.key === "SMART_ALERT_BOOST" ? { hasEarlyAlerts: true } : {}),
          ...(reward.key === "PIN_FORUM_POST" ? { pinCredits: { increment: 1 } } : {}),
        },
      });

      await tx.rewardRedemption.create({
        data: {
          userId: user.id,
          rewardKey: reward.key,
          rewardName: reward.name,
          pointsCost: reward.cost,
        },
      });

      await tx.pointTransaction.create({
        data: {
          userId: user.id,
          amount: -reward.cost,
          reason: `Redeemed: ${reward.name}`,
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          type: "SYSTEM",
          title: `Reward Unlocked: ${reward.name}`,
          message:
            reward.key === "PIN_FORUM_POST"
              ? "You received +1 Pin Credit! Open Community Forum to pin any of your questions for 48 hours."
              : `${reward.name} is now active on your Iskolarium account.`,
          linkUrl: reward.key === "PIN_FORUM_POST" ? "/forum" : "/rewards",
        },
      });
    });

    return NextResponse.json({ success: true, message: `${reward.name} unlocked!` });
  } catch (error) {
    console.error("Redeem reward error:", error);
    return NextResponse.json({ error: "Failed to redeem reward" }, { status: 500 });
  }
}
