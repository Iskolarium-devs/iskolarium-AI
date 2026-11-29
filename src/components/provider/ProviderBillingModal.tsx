"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { CheckIcon, ShieldCheckIcon, ArrowUpRightIcon } from "@/components/OutlineIcons";

interface ProviderBillingModalProps {
  open: boolean;
  isVerified: boolean;
  providerTier: string;
  annualExpiresAt?: string | null;
  campaignCredits: number;
  targetScholarshipId?: string;
  onClose: () => void;
}

export function ProviderBillingModal({
  open,
  isVerified,
  providerTier,
  annualExpiresAt,
  campaignCredits,
  targetScholarshipId,
  onClose,
}: ProviderBillingModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const headingId = useId();
  const [busyPlan, setBusyPlan] = useState<"CAMPAIGN_PASS" | "ANNUAL_PARTNER" | null>(null);
  const [error, setError] = useState("");
  const isAnnual = providerTier === "ANNUAL";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setError("");
      setBusyPlan(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const startCheckout = async (planType: "CAMPAIGN_PASS" | "ANNUAL_PARTNER") => {
    if (!isVerified) {
      setError("Your organization must be VERIFIED before purchasing billing plans.");
      return;
    }
    setBusyPlan(planType);
    setError("");
    try {
      const res = await fetch("/api/provider/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planType,
          ...(planType === "CAMPAIGN_PASS" && targetScholarshipId ? { targetScholarshipId } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.checkoutUrl) throw new Error(data.error || "Unable to initialize PayMongo checkout.");
      window.location.href = data.checkoutUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to PayMongo billing.");
      setBusyPlan(null);
    }
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      data-lenis-prevent
      onClose={onClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="fixed inset-0 m-auto p-0 rounded-2xl border border-[#E2E8F0] bg-white max-w-3xl w-[calc(100%-2rem)] max-h-[88vh] overflow-y-auto z-50 text-[#0F172A] shadow-xl"
    >
      <div className="p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#F59E0B]">
                <ShieldCheckIcon className="w-3 h-3 text-current" />
                {isAnnual ? "CURRENT PLAN & BILLING" : "SECURE ONLINE BILLING"}
              </span>
              {!isAnnual && (
                <span className="text-xs font-bold text-[#475569] tabular-nums-strict">
                  Available Credits: {campaignCredits}
                </span>
              )}
            </div>
            <h1 id={headingId} className="text-xl sm:text-2xl font-bold text-[#0F172A]">
              {isAnnual ? "Your Annual Partner Plan" : "Secure Online Billing"}
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              {isAnnual
                ? "Your institution has full unlimited access across all scholarship campaigns and official scholar channels."
                : "Pay via GCash, Maya, QRPh, or Card. Government offices and schools paying via Purchase Order can request manual activation from the team."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close billing modal"
            className="w-9 h-9 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center text-lg font-bold shrink-0 cursor-pointer"
          >
            ×
          </button>
        </div>

        {isAnnual && (
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A] border border-[#F59E0B] text-[#78350F] space-y-2 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
                ✦ Current Active Subscription: Annual Partner
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/80 border border-[#F59E0B] text-[#92400E]">
                {annualExpiresAt ? `Valid until ${new Date(annualExpiresAt).toLocaleDateString()}` : "Active · 365-Day Plan"}
              </span>
            </div>
            <p className="text-xs text-[#78350F]">
              Includes unlimited direct-apply scholarship programs, automatic applicant screening, CSV exports, and Official Scholar Announcement GCs.
            </p>
          </div>
        )}

        {!isVerified && (
          <div className="p-4 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-xs font-semibold text-[#92400E]">
            Organization verification must be approved by an Admin before checkout is unlocked.
          </div>
        )}

        {error && (
          <div role="alert" className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
            {error}
          </div>
        )}

        <div className={`grid grid-cols-1 ${isAnnual ? "max-w-xl mx-auto" : "md:grid-cols-2"} gap-5 items-stretch`}>
          {!isAnnual && (
            <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white border border-[#E2E8F0] text-[#475569]">
                    ONE-TIME · 1 SCHOLARSHIP
                  </span>
                  <h2 className="text-lg font-bold text-[#0F172A] mt-2">Campaign Pass</h2>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums-strict">₱3,500</span>
                    <span className="text-xs text-[#64748B] font-medium">/ 1 scholarship program</span>
                  </div>
                </div>
                <ul className="space-y-2.5 text-xs text-[#334155]">
                  <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-[#0A4DA2] shrink-0 mt-0.5" /><span>Receive student applications and documents directly on Iskolarium</span></li>
                  <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-[#0A4DA2] shrink-0 mt-0.5" /><span>Automatically screen and separate eligible applicants from unqualified ones</span></li>
                  <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-[#0A4DA2] shrink-0 mt-0.5" /><span>Ask students to fix missing requirements and export your shortlist to CSV</span></li>
                  <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-[#0A4DA2] shrink-0 mt-0.5" /><span>Automatically add accepted scholars to your Official Announcement Group Chat</span></li>
                </ul>
              </div>
              <button
                type="button"
                disabled={!isVerified || busyPlan !== null}
                onClick={() => startCheckout("CAMPAIGN_PASS")}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{busyPlan === "CAMPAIGN_PASS" ? "Redirecting to PayMongo..." : targetScholarshipId ? "Unlock Grant (₱3,500)" : "Get Campaign Pass (₱3,500)"}</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
              </button>
            </section>
          )}

          <section className="rounded-2xl border-2 border-[#D97706] bg-gradient-to-b from-[#FFFDF7] to-white p-6 flex flex-col justify-between space-y-5 shadow-xs">
            <div className="space-y-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A] border border-[#F59E0B] text-[#92400E]">
                  ✦ BEST VALUE · UNLIMITED PROGRAMS
                </span>
                <h2 className="text-lg font-bold text-[#0F172A] mt-2">Annual Partner</h2>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-[#B45309] tabular-nums-strict">₱15,000</span>
                  <span className="text-xs text-[#64748B] font-medium">/ year</span>
                </div>
              </div>
              <ul className="space-y-2.5 text-xs text-[#334155]">
                <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" /><span>Accept <strong>Unlimited</strong> direct student applications for 12 full months</span></li>
                <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" /><span>Full applicant screening, quick document review, and CSV exports</span></li>
                <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" /><span>Dedicated Official Group Chat created automatically for your accepted scholars</span></li>
                <li className="flex items-start gap-2"><CheckIcon className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" /><span>Verified Partner badge highlighted on all your scholarship listings</span></li>
              </ul>
            </div>

            {isAnnual ? (
              <div className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A] border border-[#F59E0B] text-[#92400E] text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-xs">
                <span>✦</span>
                <span>Active Annual Partner</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={!isVerified || busyPlan !== null}
                onClick={() => startCheckout("ANNUAL_PARTNER")}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#D97706] to-[#B45309] hover:from-[#B45309] hover:to-[#92400E] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                <span>{busyPlan === "ANNUAL_PARTNER" ? "Redirecting to PayMongo..." : "Upgrade to Annual Partner (₱15,000)"}</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
              </button>
            )}
          </section>
        </div>

        <div className="flex justify-end pt-2 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#475569] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
