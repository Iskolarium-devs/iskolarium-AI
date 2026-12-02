"use client";

import { evaluateEligibilityDetails } from "@/lib/matching";

import React, { useState, useRef } from "react";
import Link from "next/link";
import {
  GraduationCapIcon,
  BookmarkIcon,
  ArrowUpRightIcon,
  ShieldCheckIcon,
  CheckIcon,
  UsersGroupIcon,
  SlidersIcon,
  ClockIcon,
  ChevronRightIcon,
} from "@/components/OutlineIcons";

export interface Criteria {
  minGwa: number | null;
  targetUniversity: string | null;
  targetProgram: string | null;
  targetCity: string | null;
  maxIncomeBracket?: string | null;
  sourceUrl?: string | null;
}

export interface ScholarshipItem {
  benefitType?: string | null;
  institutionType?: string | null;
  schoolName?: string | null;
  isSponsored?: boolean;
  sponsoredUntil?: string | null;
  sponsorTagline?: string | null;
  id: string;
  title: string;
  provider: string;
  description: string;
  awardAmount: string | null;
  deadlineDate: string | null;
  applicationLink: string;
  status: string;
  sourceUrl?: string | null;
  aiConfidenceScore?: number | null;
  applicationMode?: string;
  requiredDocuments?: string[] | unknown;
  customQuestions?: string[] | unknown;
  linkedGroupId?: string | null;
  myApplication?: { id: string; status: string } | null;
  criteria: Criteria | null;
  isMatched: boolean;
  matchScore?: number;
  matchReasons?: string[];
}

export interface StudentProfileSummary {
  gwa?: number | null;
  university?: string | null;
  program?: string | null;
  city?: string | null;
  incomeBracket?: string | null;
}

interface ScholarshipCardProps {
  item: ScholarshipItem;
  hasProfile: boolean;
  isSavedThis: boolean;
  isSavingThis: boolean;
  onSaveAndTrack: (id: string) => void;
  onShareToGC?: (item: ScholarshipItem) => void;
  onDirectApply?: (item: ScholarshipItem) => void;
  studentProfile?: StudentProfileSummary | null;
}

function getScoreTierStyles(score: number) {
  if (score >= 90) {
    return {
      badgeClass: "bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]",
      barClass: "bg-[#FACC15]",
      label: `${score}% Match`,
      isZero: false,
    };
  }
  if (score >= 70) {
    return {
      badgeClass: "bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]",
      barClass: "bg-[#15803D]",
      label: `${score}% Match`,
      isZero: false,
    };
  }
  if (score >= 1) {
    return {
      badgeClass: "bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]",
      barClass: "bg-[#0284C7]",
      label: `${score}% Match`,
      isZero: false,
    };
  }
  return {
    badgeClass: "bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]",
    barClass: "bg-[#CBD5E1]",
    label: "Ineligible (0%)",
    isZero: true,
  };
}

function getDaysRemaining(deadlineDate: string | null): number | null {
  if (!deadlineDate) return null;
  const now = new Date();
  const target = new Date(deadlineDate);
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function normalizeIncomeLabel(tier?: string | null): "LOW" | "MIDDLE" | "HIGH" | "ANY" {
  if (!tier) return "ANY";
  const upper = tier.toUpperCase();
  if (upper.includes("LOW")) return "LOW";
  if (upper.includes("MID")) return "MIDDLE";
  if (upper.includes("HIGH")) return "HIGH";
  return "ANY";
}

function computeDisplayBreakdown(
  item: ScholarshipItem,
  studentProfile?: StudentProfileSummary | null
) {
  const studentGwa = studentProfile?.gwa ?? null;
  const minGwa = item.criteria?.minGwa ?? null;
  const studentIncome = normalizeIncomeLabel(studentProfile?.incomeBracket);
  const reqIncome = normalizeIncomeLabel(item.criteria?.maxIncomeBracket);

  // Estimate GWA component (0-100) mirroring 60% weight
  let gwaRaw = 85;
  let gwaPassed = true;
  if (studentGwa != null && minGwa != null) {
    const isScale1to5 = minGwa <= 5.0 && studentGwa <= 5.0;
    if (isScale1to5) {
      if (studentGwa > minGwa) {
        gwaPassed = false;
        gwaRaw = 0;
      } else if (minGwa <= 1.0) {
        gwaRaw = studentGwa <= 1.0 ? 100 : 70;
      } else {
        const proximity = Math.max(0, Math.min(1, (minGwa - studentGwa) / (minGwa - 1.0)));
        gwaRaw = Math.round(70 + proximity * 30);
      }
    } else {
      if (studentGwa < minGwa) {
        gwaPassed = false;
        gwaRaw = 0;
      } else {
        const proximity = Math.max(0, Math.min(1, (studentGwa - minGwa) / (100 - minGwa)));
        gwaRaw = Math.round(70 + proximity * 30);
      }
    }
  } else if (studentGwa != null) {
    if (studentGwa <= 5.0) {
      gwaRaw = Math.round(50 + Math.max(0, Math.min(1, (5.0 - studentGwa) / 4.0)) * 50);
    } else {
      gwaRaw = Math.round(Math.max(50, Math.min(100, studentGwa)));
    }
  }

  // Estimate Income component (0-100) mirroring 40% weight
  let incomeRaw = 85;
  let incomePassed = true;
  if (reqIncome === "LOW" && studentIncome === "HIGH") {
    incomePassed = false;
    incomeRaw = 0;
  } else if (reqIncome === "LOW") {
    incomeRaw = studentIncome === "LOW" ? 100 : 80;
  } else if (reqIncome === "MIDDLE") {
    incomeRaw = studentIncome === "LOW" ? 100 : studentIncome === "MIDDLE" ? 90 : 65;
  } else if (reqIncome === "HIGH") {
    incomeRaw = studentIncome === "LOW" ? 100 : studentIncome === "MIDDLE" ? 90 : 80;
  } else {
    incomeRaw = studentIncome === "LOW" ? 100 : studentIncome === "MIDDLE" ? 85 : 75;
  }

  const score = item.matchScore ?? 0;
  const gwaPoints = score === 0 ? 0 : Math.round(gwaRaw * 0.6);
  const incomePoints = score === 0 ? 0 : Math.max(0, score - gwaPoints);

  return {
    gwaRaw,
    incomeRaw,
    gwaPoints,
    incomePoints: Math.min(40, incomePoints),
    gwaPassed: score > 0 ? true : gwaPassed,
    incomePassed: score > 0 ? true : incomePassed,
  };
}

export function ScholarshipCard({
  item,
  hasProfile,
  isSavedThis,
  isSavingThis,
  onSaveAndTrack,
  onShareToGC,
  onDirectApply,
  studentProfile,
}: ScholarshipCardProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const hasTrackedViewRef = useRef(false);

  const daysRemaining = getDaysRemaining(item.deadlineDate);
  const isDeadlinePassed = daysRemaining !== null && daysRemaining < 0;
  const isUrgent = daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 14;

  const score = item.matchScore ?? 0;
  const tier = getScoreTierStyles(score);
  const hasSourceUrl = Boolean(item.sourceUrl || item.criteria?.sourceUrl);
  const isDirectInApp = item.applicationMode === "DIRECT_IN_APP";
  const breakdown = computeDisplayBreakdown(item, studentProfile);

  const openModal = () => {
    setDetailOpen(true);
    if (!hasTrackedViewRef.current) {
      hasTrackedViewRef.current = true;
      fetch(`/api/scholarships/${item.id}/view`, { method: "POST" }).catch(() => {});
    }
    setTimeout(() => {
      dialogRef.current?.showModal();
    }, 10);
  };

  const closeModal = () => {
    dialogRef.current?.close();
    setDetailOpen(false);
  };

  return (
    <div className="card-container-query h-full">
      <article
        className={`surface-card-interactive gold-hover-card flex flex-col justify-between h-full ${
          hasProfile && score === 0 ? "opacity-75" : "opacity-100"
        }`}
      >
        <div className="p-6 space-y-4">
          {/* Top Row: Provider + AUTO-UPDATED / Direct Apply + Tabular Match Percentage */}
          <div className="flex items-center justify-between gap-3 flex-nowrap min-w-0">
            <span className="text-[11px] font-bold text-[#64748B] tracking-wider uppercase truncate max-w-[52%] shrink min-w-0">
              {item.provider}
            </span>

            <div className="flex items-center gap-1.5 shrink-0 flex-nowrap justify-end">
              {isDirectInApp && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] uppercase tracking-wide whitespace-nowrap">
                  Direct Apply
                </span>
              )}
              {hasSourceUrl && (
                <span
                  title="Verified and automatically synchronized from primary source"
                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] uppercase tracking-wide whitespace-nowrap"
                >
                  <ShieldCheckIcon className="w-3 h-3 text-current" />
                  <span>AUTO-UPDATED</span>
                </span>
              )}

              {hasProfile && item.matchScore !== undefined ? (
                <span
                  className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full tabular-nums-strict whitespace-nowrap ${tier.badgeClass}`}
                >
                  {tier.label}
                </span>
              ) : (
                <span
                  title="Add your academic profile to calculate your personalized Match %"
                  className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0] whitespace-nowrap"
                >
                  Match % Locked
                </span>
              )}
            </div>
          </div>

          {/* Solid Match Compatibility Bar */}
          {hasProfile && item.matchScore !== undefined && (
            <div
              className="w-full bg-[#F1F5F9] rounded-full h-1.5 overflow-hidden"
              role="progressbar"
              aria-valuenow={score}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Match compatibility: ${score}%`}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${tier.barClass}`}
                style={{ width: `${Math.max(score, tier.isZero ? 100 : 4)}%` }}
              />
            </div>
          )}

          {/* Predictive Feed Signals (Peer affinity, GWA fit, Urgency) */}
          {hasProfile && item.matchReasons && item.matchReasons.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.matchReasons.map((reason, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[10px] font-semibold text-[#0A4DA2]"
                >
                  <CheckIcon className="w-2.5 h-2.5 text-current shrink-0" />
                  <span>{reason}</span>
                </span>
              ))}
            </div>
          )}

          {/* Title & Description with guaranteed alignment */}
          <div className="space-y-1.5 min-h-[72px]">
            <h3 className="text-base sm:text-[17px] font-bold text-[#0F172A] leading-snug line-clamp-2">
              <button
                type="button"
                onClick={openModal}
                className="text-left font-bold hover:text-[#0A4DA2] transition-colors cursor-pointer"
              >
                {item.title}
              </button>
            </h3>
            <p className="text-xs sm:text-[13px] text-[#475569] line-clamp-2 leading-relaxed">
              {item.description}
            </p>
          </div>

          {/* Grant Coverage Summary */}
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3 min-h-[58px]">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider">
                  Grant Coverage
                </span>
                {item.myApplication ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[9px] font-bold uppercase">
                    Applied · {item.myApplication.status}
                  </span>
                ) : isDirectInApp ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A4DA2] text-[9px] font-bold">
                    Direct Apply{Array.isArray(item.requiredDocuments) && item.requiredDocuments.length > 0 ? ` · ${item.requiredDocuments.length} docs` : ""}
                  </span>
                ) : null}
              </div>
              <span className="text-xs sm:text-sm font-bold text-[#0F172A] block truncate">
                {item.awardAmount || "Full Tuition / Academic Allowance"}
              </span>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                {item.benefitType === "CASH_ALLOWANCE" && (
                  <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] text-[10px] font-semibold">
                    Cash / Stipend
                  </span>
                )}
                {item.benefitType === "TUITION_DISCOUNT" && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A] text-[10px] font-semibold">
                    Tuition Discount
                  </span>
                )}
                {item.benefitType === "BOTH" && (
                  <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[10px] font-semibold">
                    Cash + Tuition
                  </span>
                )}
                {(item.institutionType === "SCHOOL" || item.schoolName) && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE] text-[10px] font-semibold truncate max-w-[180px]">
                    {item.schoolName || "School Grant"}
                  </span>
                )}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0A4DA2] shrink-0">
              <GraduationCapIcon className="w-4 h-4 text-current" />
            </div>
          </div>

          {/* Key Eligibility Chips */}
          {item.criteria && (
            <div className="flex flex-wrap gap-1.5">
              {item.criteria.minGwa != null && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#0F172A] tabular-nums-strict">
                  Min GWA: {item.criteria.minGwa.toFixed(2)}
                </span>
              )}
              {item.criteria.maxIncomeBracket && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#475569] uppercase">
                  Income: {item.criteria.maxIncomeBracket}
                </span>
              )}
              {item.criteria.targetCity && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#475569] max-w-full truncate">
                  Residency: {item.criteria.targetCity}
                </span>
              )}
              {item.criteria.targetProgram && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#475569] max-w-full truncate">
                  Major: {item.criteria.targetProgram}
                </span>
              )}
              {item.criteria.targetUniversity && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#475569] max-w-full truncate">
                  School: {item.criteria.targetUniversity}
                </span>
              )}
            </div>
          )}

          {/* Expandable "Why You Matched" Accordion */}
          {hasProfile && item.matchScore !== undefined && (
            <div className="border border-[#E2E8F0] rounded-xl bg-[#F8FAFC] overflow-hidden">
              <button
                type="button"
                aria-expanded={whyOpen}
                aria-controls={`why-panel-${item.id}`}
                onClick={() => setWhyOpen((prev) => !prev)}
                className={`w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold hover:bg-[#F1F5F9] transition-colors cursor-pointer ${score === 0 ? "text-[#B91C1C]" : "text-[#0A4DA2]"}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersIcon className="w-3.5 h-3.5 text-current" />
                  <span>{score === 0 ? "Why You Didn't Match" : "Why You Matched"}</span>
                </span>
                <ChevronRightIcon
                  className={`w-3.5 h-3.5 text-current transition-transform duration-150 ${
                    whyOpen ? "rotate-90" : ""
                  }`}
                />
              </button>

              {whyOpen && (
                <div
                  id={`why-panel-${item.id}`}
                  className="px-3.5 pb-3.5 pt-2 border-t border-[#E2E8F0] bg-white space-y-2.5 text-[11px]"
                >
                  {score === 0 ? (
                    (() => {
                      const checks = evaluateEligibilityDetails(studentProfile, item.criteria);
                      const unmet = checks.filter((c) => c.status !== "met");
                      const met = checks.filter((c) => c.status === "met");
                      const hasMissing = checks.some((c) => c.status === "missing");

                      return (
                        <div className="space-y-2.5">
                          {unmet.length > 0 ? (
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[#B91C1C]">
                                Requirements Not Met ({unmet.length})
                              </p>
                              {unmet.map((c) => (
                                <div
                                  key={c.label}
                                  className={`p-2 rounded-lg border ${
                                    c.status === "missing"
                                      ? "bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]"
                                      : "bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 font-bold">
                                    <span>{c.status === "missing" ? "⚠" : "✕"} {c.label}</span>
                                    <span className="text-[10px] font-semibold">
                                      {c.status === "missing" ? "Profile Incomplete" : "Mismatch"}
                                    </span>
                                  </div>
                                  <p className="text-[10px] mt-0.5 opacity-90">
                                    Required: <strong>{c.required}</strong> · Yours: <strong>{c.yours}</strong>
                                  </p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[#B91C1C] font-medium leading-relaxed">
                              One or more eligibility gatekeepers did not match your current profile.
                            </p>
                          )}

                          {met.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {met.map((c) => (
                                <span
                                  key={c.label}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] font-semibold"
                                >
                                  <CheckIcon className="w-3 h-3 text-current" />
                                  {c.label}
                                </span>
                              ))}
                            </div>
                          )}

                          {hasMissing && (
                            <Link
                              href="/profile"
                              className="inline-block text-[11px] font-bold text-[#0A4DA2] hover:underline pt-0.5"
                            >
                              Complete your profile to re-check eligibility →
                            </Link>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[#475569] font-medium">
                            GWA Proximity (60% weight)
                          </span>
                          <span className="font-bold text-[#0F172A] tabular-nums-strict">
                            {breakdown.gwaPoints} / 60 pts
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0A4DA2] rounded-full"
                            style={{ width: `${breakdown.gwaRaw}%` }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[#475569] font-medium">
                            Income Alignment (40% weight)
                          </span>
                          <span className="font-bold text-[#0F172A] tabular-nums-strict">
                            {breakdown.incomePoints} / 40 pts
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0284C7] rounded-full"
                            style={{ width: `${breakdown.incomeRaw}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] font-semibold">
                          <CheckIcon className="w-3 h-3 text-current" />
                          GWA Gate
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] font-semibold">
                          <CheckIcon className="w-3 h-3 text-current" />
                          Residency &amp; Major
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer: Deadline + Action Bar */}
        <div className="px-6 pb-6 pt-3.5 mt-auto border-t border-[#E2E8F0] space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[#64748B] font-medium">Deadline:</span>
            <div className="flex items-center gap-1.5">
              {isUrgent && daysRemaining !== null && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#E8453C] border border-[#FECACA] text-[10px] font-bold tabular-nums-strict">
                  <ClockIcon className="w-3 h-3 text-current" />
                  {daysRemaining === 0 ? "Due today" : `${daysRemaining}d left`}
                </span>
              )}
              <span
                className={`font-semibold tabular-nums-strict ${
                  isDeadlinePassed
                    ? "text-[#B91C1C]"
                    : isUrgent
                    ? "text-[#E8453C]"
                    : "text-[#0F172A]"
                }`}
              >
                {item.deadlineDate
                  ? new Date(item.deadlineDate).toLocaleDateString()
                  : "Rolling Evaluation"}
              </span>
            </div>
          </div>

          <div className={`grid gap-2 ${onShareToGC ? "grid-cols-3" : "grid-cols-2"}`}>
            <button
              type="button"
              onClick={openModal}
              className="min-h-[38px] px-3 py-2 text-xs font-semibold rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] transition-colors flex items-center justify-center cursor-pointer"
            >
              View Details
            </button>

            <button
              type="button"
              disabled={isSavingThis}
              onClick={() => onSaveAndTrack(item.id)}
              className={`min-h-[38px] px-3 py-2 text-xs font-semibold rounded-full border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                isSavedThis
                  ? "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A] font-bold"
                  : "bg-[#0A4DA2] hover:bg-[#083D82] text-white border-[#0A4DA2]"
              }`}
            >
              <BookmarkIcon className="w-3.5 h-3.5 text-current" />
              <span>{isSavedThis ? "Saved" : "Save"}</span>
            </button>

            {onShareToGC && (
              <button
                type="button"
                onClick={() => onShareToGC(item)}
                className="min-h-[38px] px-3 py-2 text-xs font-semibold rounded-full border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0A4DA2] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                title="Share to Announcement GC"
              >
                <UsersGroupIcon className="w-3.5 h-3.5 text-current" />
                <span>Share</span>
              </button>
            )}
          </div>

          {isDirectInApp && (
            item.myApplication ? (
              <Link
                href="/trackers"
                className="w-full min-h-[40px] px-4 py-2 text-xs font-bold rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] hover:bg-[#BBF7D0] transition-colors flex items-center justify-center gap-1.5"
              >
                <CheckIcon className="w-3.5 h-3.5 text-current" />
                <span>
                  Applied · {item.myApplication.status.replace(/_/g, " ")}
                </span>
              </Link>
            ) : (
              <button
                type="button"
                disabled={isDeadlinePassed}
                onClick={() => onDirectApply?.(item)}
                className="w-full min-h-[40px] px-4 py-2 text-xs font-bold rounded-full bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{isDeadlinePassed ? "Deadline Passed" : "Apply Directly"}</span>
              </button>
            )
          )}
        </div>
      </article>

      {/* Native <dialog> Scholarship Detail Modal */}
      {detailOpen && (
        <dialog
          ref={dialogRef}
          aria-labelledby={`dialog-title-${item.id}`}
          data-lenis-prevent
          className="fixed inset-0 m-auto p-0 rounded-2xl border border-[#E2E8F0] bg-white max-w-xl w-[calc(100%-2rem)] max-h-[85vh] overflow-y-auto z-50 text-[#0F172A] shadow-xl"
          onCancel={closeModal}
          onClick={(e) => {
            const dialog = dialogRef.current;
            if (!dialog) return;
            const rect = dialog.getBoundingClientRect();
            const isInDialog =
              rect.top <= e.clientY &&
              e.clientY <= rect.top + rect.height &&
              rect.left <= e.clientX &&
              e.clientX <= rect.left + rect.width;
            if (!isInDialog) {
              closeModal();
            }
          }}
        >
          <div className="p-6 sm:p-8 space-y-6">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                    {item.provider}
                  </span>
                  {hasSourceUrl && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                      <ShieldCheckIcon className="w-3 h-3 text-current" />
                      AUTO-UPDATED
                    </span>
                  )}
                </div>
                <h2
                  id={`dialog-title-${item.id}`}
                  className="text-xl sm:text-2xl font-bold text-[#0F172A]"
                >
                  {item.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center text-lg font-bold shrink-0 cursor-pointer"
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>

            {/* Hybrid Scoring Breakdown */}
            {hasProfile && item.matchScore !== undefined && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                    Hybrid Compatibility Score
                  </span>
                  <span
                    className={`text-xs font-extrabold px-3 py-0.5 rounded-full tabular-nums-strict ${tier.badgeClass}`}
                  >
                    {tier.label}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 bg-white rounded-lg border border-[#E2E8F0]">
                    <span className="block text-[11px] text-[#64748B]">GWA Weight (60%)</span>
                    <span className="font-bold text-[#0F172A] tabular-nums-strict">
                      {breakdown.gwaPoints} / 60 pts
                    </span>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-[#E2E8F0]">
                    <span className="block text-[11px] text-[#64748B]">Income Weight (40%)</span>
                    <span className="font-bold text-[#0F172A] tabular-nums-strict">
                      {breakdown.incomePoints} / 40 pts
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Overview & Grant Coverage */}
            <div className="space-y-4 text-xs sm:text-sm">
              <div>
                <h4 className="font-bold text-[#0F172A] uppercase tracking-wider text-xs mb-1.5">
                  Program Overview
                </h4>
                <p className="text-[#475569] leading-relaxed whitespace-pre-line">
                  {item.description}
                </p>
              </div>

              {Array.isArray(item.requiredDocuments) && item.requiredDocuments.length > 0 && (
                <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] space-y-2">
                  <h4 className="font-bold text-[#0F172A] uppercase tracking-wider text-xs">
                    Required Documents ({item.requiredDocuments.length})
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {item.requiredDocuments.map((doc, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-[#15803D] shrink-0 mt-0.5" />
                        <span>{String(doc)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                  <span className="block text-[11px] text-[#64748B] font-semibold">
                    Coverage &amp; Grant
                  </span>
                  <span className="font-bold text-[#0F172A] mt-0.5 block">
                    {item.awardAmount || "Full Tuition / Academic Allowance"}
                  </span>
                </div>
                <div className="p-3.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                  <span className="block text-[11px] text-[#64748B] font-semibold">
                    Application Deadline
                  </span>
                  <span
                    className={`font-bold mt-0.5 block tabular-nums-strict ${
                      isUrgent || isDeadlinePassed ? "text-[#E8453C]" : "text-[#0F172A]"
                    }`}
                  >
                    {item.deadlineDate
                      ? new Date(item.deadlineDate).toLocaleDateString()
                      : "Rolling Evaluation"}
                  </span>
                </div>
              </div>

              {item.criteria && (
                <div className="border-t border-[#E2E8F0] pt-4 space-y-2.5">
                  <h4 className="font-bold text-[#0F172A] uppercase tracking-wider text-xs">
                    Eligibility Requirements
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                      <span className="block text-[#64748B] font-medium">Minimum GWA</span>
                      <span className="font-bold text-[#0F172A] tabular-nums-strict">
                        {item.criteria.minGwa != null
                          ? item.criteria.minGwa.toFixed(2)
                          : "Open / No cutoff"}
                      </span>
                    </div>
                    <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                      <span className="block text-[#64748B] font-medium">Income Tier</span>
                      <span className="font-bold text-[#0F172A] uppercase">
                        {item.criteria.maxIncomeBracket || "Open to all tiers"}
                      </span>
                    </div>
                    <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                      <span className="block text-[#64748B] font-medium">Degree Major</span>
                      <span className="font-bold text-[#0F172A]">
                        {item.criteria.targetProgram || "Open to all majors"}
                      </span>
                    </div>
                    <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                      <span className="block text-[#64748B] font-medium">Target Institution</span>
                      <span className="font-bold text-[#0F172A]">
                        {item.criteria.targetUniversity || "Nationwide eligibility"}
                      </span>
                    </div>
                    {item.criteria.targetCity && (
                      <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] sm:col-span-2">
                        <span className="block text-[#64748B] font-medium">Residency</span>
                        <span className="font-bold text-[#0F172A]">
                          {item.criteria.targetCity}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-4 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={closeModal}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-full border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Close
              </button>
              {onShareToGC && (
                <button
                  type="button"
                  onClick={() => {
                    closeModal();
                    onShareToGC(item);
                  }}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] hover:bg-[#DBEAFE] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UsersGroupIcon className="w-3.5 h-3.5 text-current" />
                  <span>Share to GC</span>
                </button>
              )}
              <button
                type="button"
                disabled={isSavingThis}
                onClick={() => {
                  onSaveAndTrack(item.id);
                  closeModal();
                }}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] hover:bg-[#FDE68A] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookmarkIcon className="w-3.5 h-3.5 text-current" />
                <span>{isSavedThis ? "Saved in Trackers" : "Save & Track"}</span>
              </button>
              {isDirectInApp ? (
                item.myApplication ? (
                  <Link
                    href="/trackers"
                    onClick={closeModal}
                    className="min-h-[40px] px-5 py-2 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <CheckIcon className="w-3.5 h-3.5 text-white" />
                    <span>View Status in Tracker</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={isDeadlinePassed}
                    onClick={() => {
                      closeModal();
                      onDirectApply?.(item);
                    }}
                    className="min-h-[40px] px-5 py-2 rounded-full bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>{isDeadlinePassed ? "Deadline Passed" : "Apply Directly"}</span>
                  </button>
                )
              ) : item.applicationLink ? (
                <a
                  href={item.applicationLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>Apply Now</span>
                  <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
                </a>
              ) : (
                <span className="min-h-[40px] px-5 py-2 rounded-full bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1] text-xs font-semibold flex items-center justify-center">
                  In-Person / Office Filing
                </span>
              )}
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
