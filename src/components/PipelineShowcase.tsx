"use client";

import React, { useState, useRef, useEffect } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckIcon,
  ShieldCheckIcon,
  ClockIcon,
  SlidersIcon,
  UsersGroupIcon,
} from "./OutlineIcons";

interface PipelineStage {
  number: string;
  title: string;
  shortTitle: string;
  summary: string;
}

const STAGES: PipelineStage[] = [
  {
    number: "01",
    title: "Automated Discovery",
    shortTitle: "Discovery",
    summary:
      "Scheduled n8n workflows continuously monitor scattered agency bulletins, municipal LGU pages, and university announcements so opportunities are captured before deadlines slip.",
  },
  {
    number: "02",
    title: "AI Structuring & Localization",
    shortTitle: "Localization",
    summary:
      "Gemini parses raw flyers and announcements into standardized Philippine 1.00–5.00 GWA thresholds, residency rules, degree majors, and LOW / MIDDLE / HIGH income brackets with an AI Confidence Score.",
  },
  {
    number: "03",
    title: "Hybrid Predictive Scoring",
    shortTitle: "Scoring",
    summary:
      "Categorical gatekeepers filter ineligible requirements first, then weighted scoring combines 60% GWA proximity and 40% income alignment into a transparent compatibility percentage.",
  },
  {
    number: "04",
    title: "Predictive Feed & Scholar GCs",
    shortTitle: "Feed & GCs",
    summary:
      "Scholarships appear ranked by your match percentage alongside AUTO-UPDATED source tags, urgent deadline countdowns, and student-led Announcement GCs.",
  },
];

export function PipelineShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // References for GSAP horizontal pan
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  // Interactive preview controls for Stage 03 (Hybrid Predictive Scoring)
  const [sampleGwa, setSampleGwa] = useState<1.25 | 1.75 | 2.25>(1.25);
  const [sampleIncome, setSampleIncome] = useState<"LOW" | "MIDDLE">("LOW");

  // Deterministic preview calculation matching 60% GWA + 40% Income (Min GWA 2.00)
  const gwaComponent = sampleGwa === 1.25 ? 58 : sampleGwa === 1.75 ? 50 : 0;
  const incomeComponent = sampleIncome === "LOW" ? 38 : 26;
  const isGatekeeperEligible = sampleGwa <= 2.0;
  const previewScore = isGatekeeperEligible ? gwaComponent + incomeComponent : 0;

  const currentStage = STAGES[activeIndex];

  // Auto-advance through flashcard sections one-by-one (~4.5s per stage)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion || isPaused) return;

    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % STAGES.length);
    }, 4500);

    return () => clearInterval(timer);
  }, [isPaused]);

  // GSAP Horizontal Slide across the 4 uniform cards inside exact card-width viewport
  useGSAP(
    () => {
      if (!viewportRef.current || !trackRef.current) return;

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      const animDuration = prefersReducedMotion ? 0 : 0.55;
      const animEase = "power3.inOut";

      // 1. Pan the track along X-axis: each card takes exactly 100% of viewport width
      gsap.to(trackRef.current, {
        xPercent: -activeIndex * 100,
        duration: animDuration,
        ease: animEase,
        overwrite: "auto",
      });

      // 2. Animate progress bar fill in sync
      if (progressBarRef.current) {
        const progressTarget = ((activeIndex + 1) / STAGES.length) * 100;
        gsap.to(progressBarRef.current, {
          width: `${progressTarget}%`,
          duration: animDuration,
          ease: animEase,
          overwrite: "auto",
        });
      }

      // 3. Set active card to opacity 1, non-active cards fade to 0 so there's zero side peeking
      cardRefs.current.forEach((card, idx) => {
        if (!card) return;
        const isActive = idx === activeIndex;

        gsap.to(card, {
          opacity: isActive ? 1 : 0,
          scale: isActive ? 1 : 0.98,
          duration: animDuration,
          ease: animEase,
          overwrite: "auto",
        });
      });
    },
    { dependencies: [activeIndex], scope: containerRef }
  );

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? STAGES.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === STAGES.length - 1 ? 0 : prev + 1));
  };

  // Keyboard navigation support
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      handlePrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      handleNext();
    }
  };

  return (
    <section
      ref={containerRef}
      id="how-it-works"
      aria-labelledby="pipeline-heading"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 focus:outline-none"
    >
      {/* ── SECTION HEADER & CONTROLS (Max-w-6xl aligned) ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-6">
        <div className="max-w-2xl space-y-2">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-[#0A4DA2]">
            System Architecture
          </span>
          <h2
            id="pipeline-heading"
            className="text-fluid-section font-bold text-[#0F172A]"
          >
            From scattered bulletins to ranked matches
          </h2>
          <p className="text-sm sm:text-base text-[#475569]">
            Inspect each stage of the Iskolarium pipeline—from automated source discovery to transparent student scoring.
          </p>
        </div>

        {/* Stepper Counter & Prev/Next Controls */}
        <div className="flex items-center gap-3 shrink-0">
          <span
            className="px-3.5 py-1.5 rounded-full bg-white border border-[#E2E8F0] text-xs font-bold text-[#0F172A] tabular-nums-strict"
            aria-live="polite"
          >
            {currentStage.number} / 04
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous pipeline stage"
              className="w-9 h-9 rounded-full bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeftIcon className="w-4 h-4 text-current" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next pipeline stage"
              className="w-9 h-9 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRightIcon className="w-4 h-4 text-current" />
            </button>
          </div>
        </div>
      </div>

      {/* Step Selector Pills & Progress Indicator */}
      <div className="space-y-3 mb-6">
        <div
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
          role="tablist"
          aria-label="Pipeline stages"
        >
          {STAGES.map((stage, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={stage.number}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`stage-panel-${stage.number}`}
                onClick={() => setActiveIndex(idx)}
                className={`px-4 py-3 rounded-2xl border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                  isSelected
                    ? "bg-[#F97316] border-[#F97316] text-white shadow-xs"
                    : "bg-white border-[#E2E8F0] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                }`}
              >
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full tabular-nums-strict shrink-0 ${
                    isSelected
                      ? "bg-white text-[#F97316]"
                      : "bg-[#F1F5F9] text-[#475569]"
                  }`}
                >
                  {stage.number}
                </span>
                <span className="text-xs sm:text-sm font-semibold truncate">
                  {stage.shortTitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Solid Synchronized Progress Indicator */}
        <div
          className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden"
          aria-hidden="true"
        >
          <div
            ref={progressBarRef}
            className="h-full bg-[#F97316] rounded-full"
            style={{ width: `${((activeIndex + 1) / STAGES.length) * 100}%` }}
          />
        </div>
      </div>

      {/* ── CARD VIEWPORT (Exact Single-Card Width, Zero Side Peeking) ── */}
      <div
        ref={viewportRef}
        className="w-full overflow-hidden rounded-2xl"
      >
        <div
          ref={trackRef}
          className="flex w-full will-change-transform"
        >
          {STAGES.map((stage, idx) => {
            const isSelected = idx === activeIndex;

            return (
              <div
                key={stage.number}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                id={`stage-panel-${stage.number}`}
                role="tabpanel"
                aria-hidden={!isSelected}
                className={`w-full shrink-0 min-w-full h-[480px] sm:h-[420px] md:h-[370px] surface-card p-6 sm:p-8 md:p-10 bg-white border border-[#E2E8F0] flex flex-col justify-center transition-colors duration-300 ${
                  isSelected ? "pointer-events-auto" : "pointer-events-none"
                }`}
              >
                <div className="grid grid-cols-1 md:grid-cols-[1fr_1.18fr] gap-6 sm:gap-8 items-center h-full">
                  {/* Left: Editorial Narrative Column */}
                  <div className="space-y-3.5 sm:space-y-4">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold tabular-nums-strict">
                      <span>Stage {stage.number} of 04</span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold text-[#0F172A] leading-tight">
                      {stage.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                      {stage.summary}
                    </p>
                    <div className="pt-1 flex items-center gap-2 text-xs font-semibold text-[#64748B]">
                      <span>Use step pills or arrows above to inspect each stage</span>
                    </div>
                  </div>

                  {/* Right: Stage-Specific Interactive Preview Panel (Fixed Inner Height) */}
                  <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 h-[240px] sm:h-[260px] md:h-[290px] flex flex-col justify-center overflow-hidden">
                    {idx === 0 && (
                      <div className="space-y-2.5 sm:space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold text-[#475569] pb-2 border-b border-[#E2E8F0]">
                          <span>n8n Automated Source Queue</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] text-[10px] sm:text-[11px]">
                            Polling Active
                          </span>
                        </div>
                        {[
                          {
                            source: "CHED Regional Office IV-A Bulletin",
                            channel: "Official Web Portal",
                            status: "Captured",
                          },
                          {
                            source: "DOST-SEI Undergraduate Advisory",
                            channel: "Agency Announcement",
                            status: "Captured",
                          },
                          {
                            source: "Provincial LGU Tertiary Assistance",
                            channel: "Public Facebook Page",
                            status: "Queued",
                          },
                        ].map((item) => (
                          <div
                            key={item.source}
                            className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 sm:p-3 flex items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                                {item.source}
                              </p>
                              <p className="text-[10px] sm:text-[11px] text-[#64748B]">
                                {item.channel}
                              </p>
                            </div>
                            <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] shrink-0">
                              {item.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {idx === 1 && (
                      <div className="space-y-3 sm:space-y-3.5">
                        <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                          <span className="text-xs font-bold text-[#475569]">
                            Normalized Philippine Schema
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] tabular-nums-strict">
                            <ShieldCheckIcon className="w-3.5 h-3.5 text-current" />
                            AI Confidence: 94%
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 sm:p-3">
                            <span className="block text-[10px] sm:text-[11px] font-semibold text-[#64748B]">
                              Min GWA (1.00–5.00)
                            </span>
                            <span className="block text-xs sm:text-sm font-bold text-[#0F172A] mt-0.5 tabular-nums-strict">
                              2.00 or better
                            </span>
                          </div>
                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 sm:p-3">
                            <span className="block text-[10px] sm:text-[11px] font-semibold text-[#64748B]">
                              Income Ceiling
                            </span>
                            <span className="block text-xs sm:text-sm font-bold text-[#0F172A] mt-0.5">
                              LOW / MIDDLE
                            </span>
                          </div>
                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 sm:p-3">
                            <span className="block text-[10px] sm:text-[11px] font-semibold text-[#64748B]">
                              Residency Gate
                            </span>
                            <span className="block text-xs sm:text-sm font-bold text-[#0F172A] mt-0.5 truncate">
                              Batangas Province
                            </span>
                          </div>
                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 sm:p-3">
                            <span className="block text-[10px] sm:text-[11px] font-semibold text-[#64748B]">
                              Degree Majors
                            </span>
                            <span className="block text-xs sm:text-sm font-bold text-[#0F172A] mt-0.5 truncate">
                              BSCS, BSIT, Eng
                            </span>
                          </div>
                        </div>

                        <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 sm:p-3 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#475569] text-[11px]">
                              Verification Confidence
                            </span>
                            <span className="font-bold text-[#15803D] tabular-nums-strict text-[11px]">
                              94 / 100
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#15803D] rounded-full"
                              style={{ width: "94%" }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {idx === 2 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#475569]">
                            <SlidersIcon className="w-3.5 h-3.5 text-[#0A4DA2]" />
                            <span>Formula Preview</span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums-strict border ${
                              previewScore >= 90
                                ? "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]"
                                : previewScore > 0
                                ? "bg-[#EFF6FF] text-[#0A4DA2] border-[#BFDBFE]"
                                : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                            }`}
                          >
                            {isGatekeeperEligible ? `${previewScore}% Match` : "0% Ineligible"}
                          </span>
                        </div>

                        {/* Interactive Sample Toggles */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2 space-y-1">
                            <span className="block text-[10px] font-semibold text-[#64748B]">
                              Test GWA (Req: 2.00)
                            </span>
                            <div className="flex gap-1">
                              {([1.25, 1.75, 2.25] as const).map((val) => (
                                <button
                                  key={val}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSampleGwa(val);
                                  }}
                                  className={`flex-1 py-1 text-[11px] font-bold rounded border tabular-nums-strict cursor-pointer transition-colors ${
                                    sampleGwa === val
                                      ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                                      : "bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]"
                                  }`}
                                >
                                  {val.toFixed(2)}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="bg-white border border-[#E2E8F0] rounded-xl p-2 space-y-1">
                            <span className="block text-[10px] font-semibold text-[#64748B]">
                              Test Income Tier
                            </span>
                            <div className="flex gap-1">
                              {(["LOW", "MIDDLE"] as const).map((tier) => (
                                <button
                                  key={tier}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSampleIncome(tier);
                                  }}
                                  className={`flex-1 py-1 text-[11px] font-bold rounded border cursor-pointer transition-colors ${
                                    sampleIncome === tier
                                      ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                                      : "bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]"
                                  }`}
                                >
                                  {tier}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Formula Breakdown */}
                        <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 sm:p-3 space-y-2">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="font-semibold text-[#475569]">
                                GWA Weight (60%)
                              </span>
                              <span className="font-bold text-[#0F172A] tabular-nums-strict">
                                {isGatekeeperEligible ? `${gwaComponent}/60` : "Gate Failed"}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#0A4DA2] rounded-full transition-all duration-200"
                                style={{
                                  width: `${isGatekeeperEligible ? (gwaComponent / 60) * 100 : 0}%`,
                                }}
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="font-semibold text-[#475569]">
                                Income Weight (40%)
                              </span>
                              <span className="font-bold text-[#0F172A] tabular-nums-strict">
                                {isGatekeeperEligible ? `${incomeComponent}/40` : "0/40"}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#0284C7] rounded-full transition-all duration-200"
                                style={{
                                  width: `${isGatekeeperEligible ? (incomeComponent / 40) * 100 : 0}%`,
                                }}
                              />
                            </div>
                          </div>

                          <div className="pt-1 border-t border-[#E2E8F0] flex gap-2 text-[10px] font-semibold text-[#15803D]">
                            <span className="inline-flex items-center gap-0.5">
                              <CheckIcon className="w-3 h-3 text-current" />
                              Residency Passed
                            </span>
                            <span className="inline-flex items-center gap-0.5">
                              <CheckIcon className="w-3 h-3 text-current" />
                              Major Passed
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {idx === 3 && (
                      <div className="space-y-2.5 sm:space-y-3">
                        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                              DOST-SEI Merit Scholarship
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                                AUTO-UPDATED
                              </span>
                              <span className="text-[10px] sm:text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] tabular-nums-strict">
                                96% Match
                              </span>
                            </div>
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-[#0F172A]">
                            Undergraduate Science &amp; Technology Grant
                          </p>
                          <div className="flex items-center justify-between text-[11px] pt-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#E8453C] border border-[#FECACA] font-bold tabular-nums-strict">
                              <ClockIcon className="w-3 h-3 text-current" />
                              5 days left
                            </span>
                            <span className="text-[#0A4DA2] font-semibold">
                              View Why You Matched →
                            </span>
                          </div>
                        </div>

                        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-3.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
                              <UsersGroupIcon className="w-4 h-4 text-[#0A4DA2]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0F172A] truncate">
                                DOST-SEI Scholars Circle · Pinned Alert
                              </p>
                              <p className="text-[10px] sm:text-[11px] text-[#475569] truncate">
                                Updated submission portal &amp; Form E1 requirements shared.
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] shrink-0">
                            Pinned
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
