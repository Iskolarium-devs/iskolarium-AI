"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RewardCatalogItem } from "@/lib/rewards";

interface Transaction {
  id: string;
  amount: number;
  reason: string;
  createdAt: string;
}

export default function RewardsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<RewardCatalogItem[]>([]);
  const [balance, setBalance] = useState(0);
  const [activeBadge, setActiveBadge] = useState<string | null>(null);
  const [hasEarlyAlerts, setHasEarlyAlerts] = useState(false);
  const [pinCredits, setPinCredits] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [redeemingKey, setRedeemingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadRewards = useCallback(async () => {
    try {
      const res = await fetch("/api/rewards", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setCatalog(data.catalog ?? []);
      setBalance(data.balance ?? 0);
      setActiveBadge(data.activeBadge ?? null);
      setHasEarlyAlerts(Boolean(data.hasEarlyAlerts));
      setPinCredits(data.pinCredits ?? 0);
      setTransactions(data.transactions ?? []);
    } catch {} finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadRewards();
  }, [loadRewards]);

  const handleRedeem = async (rewardKey: string) => {
    setRedeemingKey(rewardKey);
    setFeedback(null);
    try {
      const res = await fetch("/api/rewards/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Could not redeem reward." });
      } else {
        setFeedback({ type: "ok", text: data.message || "Reward unlocked!" });
        loadRewards();
      }
    } catch {
      setFeedback({ type: "err", text: "Network error. Please try again." });
    } finally {
      setRedeemingKey(null);
    }
  };

  const isOwned = (key: string) => {
    if (key === "SMART_ALERT_BOOST") return hasEarlyAlerts;
    if (key === "BADGE_VERIFIED_SCOUT") return activeBadge === "Verified Scout" || activeBadge === "Gold Torch";
    if (key === "BADGE_GOLD_TORCH") return activeBadge === "Gold Torch";
    return false;
  };

  return (
    <div className="min-h-screen pb-16">
      <section className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 py-8">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] mb-2">
              Iskolar Scout Rewards
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
              Redeem Your Scout Points
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-1">
              Earn +50 pts for every scholarship tip verified by our admins and unlock community perks.
            </p>
          </div>

          <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl px-5 py-3.5 text-right shrink-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0A4DA2]">Available Balance</p>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums-strict">{balance} pts</p>
            <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-[#475569]">
              {activeBadge && <span>Badge: <strong>{activeBadge}</strong></span>}
              {pinCredits > 0 && <span>· {pinCredits} Pin Credit{pinCredits !== 1 ? "s" : ""}</span>}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 mt-8 space-y-8">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl text-xs font-semibold border ${
              feedback.type === "ok"
                ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-3">
            Available Perks & Badges
          </h2>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-44 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {catalog.map((item) => {
                const owned = isOwned(item.key);
                const canAfford = balance >= item.cost;
                return (
                  <article
                    key={item.key}
                    className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569]">
                          {item.tagline}
                        </span>
                        <span className="text-xs font-bold text-[#0A4DA2] tabular-nums-strict">
                          {item.cost} pts
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#0F172A] mt-2.5">{item.name}</h3>
                      <p className="text-xs text-[#475569] mt-1 leading-relaxed">{item.description}</p>
                    </div>

                    <div className="pt-2 flex items-center justify-between gap-3">
                      {item.key === "PIN_FORUM_POST" && pinCredits > 0 ? (
                        <Link href="/forum" className="text-xs font-semibold text-[#0A4DA2] hover:underline">
                          Use {pinCredits} credit in Forum →
                        </Link>
                      ) : (
                        <span />
                      )}

                      <button
                        type="button"
                        disabled={owned || !canAfford || redeemingKey === item.key}
                        onClick={() => handleRedeem(item.key)}
                        className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          owned
                            ? "bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] cursor-default"
                            : canAfford
                              ? "bg-[#0A4DA2] hover:bg-[#083D82] text-white"
                              : "bg-[#F1F5F9] text-[#94A3B8] cursor-not-allowed"
                        }`}
                      >
                        {owned
                          ? "Unlocked"
                          : redeemingKey === item.key
                            ? "Redeeming…"
                            : canAfford
                              ? "Redeem Perk"
                              : `Need ${item.cost - balance} more pts`}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Scout Points Ledger
          </h2>
          {transactions.length === 0 ? (
            <p className="text-xs text-[#64748B] py-4">
              No point transactions yet. Submit a scholarship tip from the home page to earn +50 pts upon admin approval!
            </p>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {transactions.map((t) => (
                <li key={t.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{t.reason}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {new Date(t.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`font-bold tabular-nums-strict ${
                      t.amount >= 0 ? "text-[#15803D]" : "text-[#B91C1C]"
                    }`}
                  >
                    {t.amount >= 0 ? `+${t.amount}` : t.amount} pts
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
