"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { CheckIcon, ShieldCheckIcon, ArrowUpRightIcon } from "@/components/OutlineIcons";

interface ProviderBillingModalProps {
  open: boolean;
  isVerified: boolean;
  providerTier: string;
  campaignCredits: number;
  targetScholarshipId?: string;
  onClose: () => void;
}

export function ProviderBillingModal({
  open,
  isVerified,
  providerTier,
  campaignCredits,
  targetScholarshipId,
  onClose,
}: ProviderBillingModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const headingId = useId();

  const [busyPlan, setBusyPlan] = useState<"CAMPAIGN_PASS" | "ANNUAL_PARTNER" | null>(
    null
  );
  const [error, setError] = useState("");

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

  // Fallback light-dismiss for browsers without native <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const handleDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handleUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handleDown);
    dialog.addEventListener("pointerup", handleUp);
    return () => {
      dialog.removeEventListener("pointerdown", handleDown);
      dialog.removeEventListener("pointerup", handleUp);
    };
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
          ...(planType === "CAMPAIGN_PASS" && targetScholarshipId
            ? { targetScholarshipId }
            : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.checkoutUrl) {
        throw new Error(data.error || "Unable to initialize PayMongo checkout.");
      }

      window.location.href = data.checkoutUrl;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect to PayMongo billing."
      );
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
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]">
                <ShieldCheckIcon className="w-3 h-3 text-current" />
                PayMongo Verified Billing
              </span>
              <span className="text-xs font-bold text-[#475569] tabular-nums-strict">
                Current Credits: {campaignCredits}
              </span>
            </div>
            <h1 id={headingId} className="text-xl sm:text-2xl font-bold text-[#0F172A]">
              Enable Direct In-App Applications &amp; Gatekeeper ATS
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              Pay via GCash, Maya, QRPh, or Card. LGU &amp; University PO partners can request Admin activation.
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

        {!isVerified && (
          <div className="p-4 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-xs font-semibold text-[#92400E]">
            Organization verification must be approved by an Admin before checkout is unlocked.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* Plan 1: Campaign Pass */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white border border-[#E2E8F0] text-[#475569]">
                  Per Scholarship Cycle
                </span>
                <h2 className="text-lg font-bold text-[#0F172A] mt-2">
                  Campaign Pass
                </h2>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums-strict">
                    ₱3,500
                  </span>
                  <span className="text-xs text-[#64748B] font-medium">
                    / +1 Campaign Credit
                  </span>
                </div>
              </div>

              <ul className="space-y-2.5 text-xs text-[#334155]">
                <li className="flex items-start gap-2">
                  <CheckIcon className="w-4 h-4 text-[#0A4DA2] shrink-0 mt-0.5" />
                  <span>Unlock Direct In-App Applications on 1 scholarship program</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckIcon className="w-4 h-4 text-[#0A4DA2] shrink-0 mt-0.5" />
                  <span>Gatekeeper ATS separating Eligible vs. Flagged candidates</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckIcon className="w-4 h-4 text-[#0A4DA2] shrink-0 mt-0.5" />
                  <span>NEEDS_REVISION student feedback &amp; shortlist CSV export</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckIcon className="w-4 h-4 text-[#0A4DA2] shrink-0 mt-0.5" />
                  <span>Atomic Official Scholar GC enrollment on acceptance</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              disabled={!isVerified || busyPlan !== null}
              onClick={() => startCheckout("CAMPAIGN_PASS")}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>
                {busyPlan === "CAMPAIGN_PASS"
                  ? "Redirecting to PayMongo..."
                  : targetScholarshipId
                    ? "Unlock Grant (₱3,500)"
                    : "Buy Campaign Pass (₱3,500)"}
              </span>
              <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
            </button>
          </section>

          {/* Plan 2: Annual Partner */}
          <section className="rounded-2xl border-2 border-[#15803D] bg-white p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D]">
                  Best Value · Unlimited Grants
                </span>
                <h2 className="text-lg font-bold text-[#0F172A] mt-2">
                  Annual Partner
                </h2>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-[#15803D] tabular-nums-strict">
                    ₱15,000
                  </span>
                  <span className="text-xs text-[#64748B] font-medium">/ year</span>
                </div>
              </div>

              <ul className="space-y-2.5 text-xs text-[#334155]">
                <li className="flex items-start gap-2">
                  <CheckIcon className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <span>
                    <strong>Unlimited</strong> Direct In-App Applications for 365 days
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckIcon className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <span>Full Gatekeeper ATS + slide-over evaluator &amp; CSV exports</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckIcon className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <span>Auto-created Official Scholar GCs for accepted cohorts</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckIcon className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <span>Dedicated Partner badge across your scholarship feeds</span>
                </li>
              </ul>
            </div>

            {providerTier === "ANNUAL" ? (
              <div className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5">
                <CheckIcon className="w-4 h-4 text-current" />
                <span>Active Annual Partner</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={!isVerified || busyPlan !== null}
                onClick={() => startCheckout("ANNUAL_PARTNER")}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>
                  {busyPlan === "ANNUAL_PARTNER"
                    ? "Redirecting to PayMongo..."
                    : "Upgrade to Annual Partner (₱15,000)"}
                </span>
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
