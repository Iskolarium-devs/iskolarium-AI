"use client";

import { PhAcademicFields, PhResidencyCascade } from "@/components/common/PhLocationAndAcademicFields";

import React, { useEffect, useId, useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { InteractiveDotMatrix } from "@/components/motion/InteractiveDotMatrix";
import {
  CheckIcon,
  ChevronLeftIcon,
  GraduationCapIcon,
  ShieldCheckIcon,
  StudentIcon,
} from "@/components/OutlineIcons";

gsap.registerPlugin(useGSAP);

interface RoleOnboardingClientProps {
  userName: string;
  userEmail: string;
  initialRole: string;
  initialVerificationStatus: string;
  initialOrgName: string | null;
  initialOrgType: string | null;
  initialWebsiteUrl: string | null;
  initialProofUrl: string | null;
}

type SelectableRole = "STUDENT" | "PROVIDER";

const ORG_TYPES = ["School", "Government", "NGO", "Corporate", "Other"] as const;

export function RoleOnboardingClient({
  userName,
  userEmail,
  initialRole,
  initialVerificationStatus,
  initialOrgName,
  initialOrgType,
  initialWebsiteUrl,
  initialProofUrl,
}: RoleOnboardingClientProps) {
  const isResubmittingRejected =
    initialRole === "PROVIDER" && initialVerificationStatus === "REJECTED";

  const [step, setStep] = useState<"choose" | "student-profile" | "provider-verify">(
    isResubmittingRejected ? "provider-verify" : "choose"
  );
  const [selectedRole, setSelectedRole] = useState<SelectableRole>(
    isResubmittingRejected ? "PROVIDER" : "STUDENT"
  );

  // Student Step 02 profile state
  const [gwa, setGwa] = useState("");
  const [age, setAge] = useState("");
  const [region, setRegion] = useState("");
  const [province, setProvince] = useState("");
  const [incomeBracket, setIncomeBracket] = useState("");
  const [city, setCity] = useState("");
  const [program, setProgram] = useState("");
  const [university, setUniversity] = useState("");

  // Provider form state
  const [organizationName, setOrganizationName] = useState(initialOrgName ?? "");
  const [organizationType, setOrganizationType] = useState(
    initialOrgType && ORG_TYPES.includes(initialOrgType as (typeof ORG_TYPES)[number])
      ? initialOrgType
      : ""
  );
  const [officialWebsiteUrl, setOfficialWebsiteUrl] = useState(initialWebsiteUrl ?? "");
  const [verificationProofUrl, setVerificationProofUrl] = useState(initialProofUrl ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  // IDs for accessible labels, hints, and error regions
  const uid = useId();
  const orgNameId = `${uid}-org-name`;
  const orgNameHintId = `${uid}-org-name-hint`;
  const orgNameErrorId = `${uid}-org-name-error`;

  const orgTypeId = `${uid}-org-type`;
  const orgTypeHintId = `${uid}-org-type-hint`;
  const orgTypeErrorId = `${uid}-org-type-error`;

  const websiteId = `${uid}-website`;
  const websiteHintId = `${uid}-website-hint`;
  const websiteErrorId = `${uid}-website-error`;

  const proofId = `${uid}-proof`;
  const proofHintId = `${uid}-proof-hint`;
  const proofErrorId = `${uid}-proof-error`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stepPanelRef = useRef<HTMLDivElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announcedFieldRef = useRef<Element | null>(null);

  // Animate flashcards & step panels safely with gsap.matchMedia()
  useGSAP(
    () => {
      if (!stepPanelRef.current) return;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (step === "choose") {
          const cards = stepPanelRef.current?.querySelectorAll(".role-flashcard");
          if (cards && cards.length > 0) {
            gsap.fromTo(
              cards,
              { opacity: 0, y: 14 },
              {
                opacity: 1,
                y: 0,
                duration: 0.42,
                stagger: 0.09,
                ease: "power3.out",
                clearProps: "transform",
              }
            );
          }
        } else {
          gsap.fromTo(
            stepPanelRef.current,
            { opacity: 0, y: 12 },
            {
              opacity: 1,
              y: 0,
              duration: 0.36,
              ease: "power3.out",
              clearProps: "transform",
            }
          );
        }
      });

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [step] }
  );

  // Sync aria-invalid & aria-describedby with CSS :user-invalid (plus WeakMap fallback)
  useEffect(() => {
    const formEl = formRef.current;
    if (step !== "provider-verify" || !formEl) return;

    const supportsUserInvalid =
      typeof CSS !== "undefined" && CSS.supports("selector(:user-invalid)");
    const dirtyState = new WeakMap<Element, { hasInteracted: boolean; hasBlurred: boolean }>();
    const flagged = new WeakSet<Element>();
    const announced = new WeakSet<Element>();

    const getControlLabel = (el: HTMLElement): string => {
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) {
        const label = el.labels?.[0];
        if (label) {
          return label.textContent?.replace(/\*/g, "").trim() ?? "";
        }
      }
      return "";
    };

    const linkError = (el: HTMLElement, shown: boolean) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const baseHint = el.dataset.hint;
      const existing = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (baseHint && !existing.includes(baseHint)) {
        existing.unshift(baseHint);
      }
      if (shown) existing.push(errorId);
      if (existing.length) el.setAttribute("aria-describedby", existing.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const announceError = (el: HTMLElement) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const errorNode = document.getElementById(errorId);
      if (!errorNode) return;

      const labelText = getControlLabel(el);
      const messageText = errorNode.textContent?.replace(/^Error:\s*/i, "").trim() ?? "";
      if (!messageText) return;

      if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
      setLiveAnnouncement("");
      announcedFieldRef.current = el;

      announceTimerRef.current = setTimeout(() => {
        setLiveAnnouncement(labelText ? `${labelText}: ${messageText}` : messageText);
      }, 500);
    };

    const syncAria = (el: EventTarget | null, announce = false) => {
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) return;

      let invalid = false;
      if (supportsUserInvalid) {
        invalid = el.matches(":user-invalid");
      } else {
        const state = dirtyState.get(el);
        invalid = Boolean(state?.hasBlurred && !el.validity.valid);
        el.classList.toggle("user-invalid-fallback", invalid);
        el.classList.toggle("user-valid-fallback", Boolean(state?.hasBlurred && el.validity.valid));
      }

      if (invalid) {
        if (announce && !announced.has(el)) {
          announceError(el);
          announced.add(el);
        }
        el.setAttribute("aria-invalid", "true");
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
        el.setAttribute("aria-invalid", "false");
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedFieldRef.current === el) {
          if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
          setLiveAnnouncement("");
        }
      }
    };

    // Start every control at aria-invalid="false"
    formEl.querySelectorAll("input, select").forEach((el) => syncAria(el));

    const onBlur = (e: FocusEvent) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
        const state = dirtyState.get(target) || { hasInteracted: false, hasBlurred: false };
        state.hasBlurred = true;
        dirtyState.set(target, state);
      }
      syncAria(target, true);
    };

    const onInput = (e: Event) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
        const state = dirtyState.get(target) || { hasInteracted: false, hasBlurred: false };
        state.hasInteracted = true;
        dirtyState.set(target, state);
        if (target.hasAttribute("aria-invalid")) syncAria(target);
      }
    };

    const onChange = (e: Event) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
        const state = dirtyState.get(target) || { hasInteracted: false, hasBlurred: false };
        state.hasInteracted = true;
        state.hasBlurred = true;
        dirtyState.set(target, state);
      }
      syncAria(target, true);
    };

    const onInvalid = (e: Event) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
        dirtyState.set(target, { hasInteracted: true, hasBlurred: true });
        announced.add(target);
        syncAria(target);
      }
    };

    formEl.addEventListener("blur", onBlur, true);
    formEl.addEventListener("input", onInput);
    formEl.addEventListener("change", onChange, true);
    formEl.addEventListener("invalid", onInvalid, true);

    return () => {
      formEl.removeEventListener("blur", onBlur, true);
      formEl.removeEventListener("input", onInput);
      formEl.removeEventListener("change", onChange, true);
      formEl.removeEventListener("invalid", onInvalid, true);
      if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    };
  }, [step]);

  const handleStudentSubmit = async (skipProfile: boolean) => {
    setServerError("");

    if (!skipProfile && !gwa.trim() && !age.trim() && !incomeBracket && !city.trim() && !program.trim() && !university.trim()) {
      setServerError("Enter at least one academic detail to unlock Match %, or click \"Skip for now\" below.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "STUDENT",
          skipProfile,
          studentProfile: skipProfile
            ? undefined
            : {
                gwa: gwa.trim() || null,
                age: age.trim() ? Number(age.trim()) : null,
                region: region || null,
                province: province || null,
                incomeBracket: incomeBracket || null,
                city: city.trim() || null,
                program: program.trim() || null,
                university: university.trim() || null,
              },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to save your setup.");
      }
      window.location.href = data.redirectTo || "/";
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Failed to complete scholar setup.");
      setSubmitting(false);
    }
  };

  const handleProviderSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError("");

    const form = e.currentTarget;
    if (!form.checkValidity()) {
      // Trigger invalid events for :user-invalid / ARIA sync, then focus first failing field
      const controls = Array.from(
        form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")
      );
      for (const control of controls) {
        control.checkValidity();
      }
      const firstInvalid = controls.find((c) => !c.validity.valid);
      firstInvalid?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "PROVIDER",
          organizationName: organizationName.trim(),
          organizationType,
          officialWebsiteUrl: officialWebsiteUrl.trim(),
          verificationProofUrl: verificationProofUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit verification details.");
      }
      window.location.href = data.redirectTo || "/provider";
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Failed to submit provider verification."
      );
      setSubmitting(false);
    }
  };

  return (
    <div ref={containerRef} className="relative overflow-hidden flex-1 bg-[#F4F8FF]">
      <InteractiveDotMatrix />

      {/* Single polite live region for screen reader error announcements */}
      <div aria-live="polite" className="visually-hidden">
        {liveAnnouncement}
      </div>

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {/* Top Context Banner */}
        {step !== "choose" && (
<header className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-[11px] font-bold uppercase tracking-wider mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0A4DA2]" aria-hidden="true" />
              Account Setup · {userEmail}
            </div>
            <h1 className="text-fluid-section font-bold text-[#0F172A] tracking-tight">
              {step === "student-profile"
                  ? "Set up your academic profile"
                  : "Verify your scholarship organization"}
            </h1>
            <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
              {step === "student-profile"
                  ? "Add your GWA, income tier, and residency to unlock personalized Match % scores — or skip for now and browse the general catalog."
                  : "Submit your official institutional details for admin review. Once verified, your published grants go straight to the live Scholar Feed."}
            </p>
          </div>

          <div
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-[#E2E8F0] text-xs font-bold text-[#0A4DA2] tabular-nums-strict shrink-0 self-start sm:self-auto"
            aria-label="Step 2 of 2"
          >
            <span className="text-[#64748B] font-semibold">STEP</span>
            <span>02 / 02</span>
          </div>
        </header>
)}

        {isResubmittingRejected && (
          <div
            role="status"
            className="mb-6 surface-card p-4 border-l-4 border-l-[#E8453C] bg-[#FEF2F2] text-[#B91C1C] text-xs sm:text-sm font-medium"
          >
            Your previous provider verification was declined. Update your organization details or
            accreditation proof below to re-enter the review queue.
          </div>
        )}

        {serverError && (
          <div
            role="alert"
            className="mb-6 surface-card p-4 border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs sm:text-sm font-semibold"
          >
            {serverError}
          </div>
        )}

        {/* Animated Step Body */}
        <div ref={stepPanelRef}>
          {step === "choose" ? (
            <section
              aria-labelledby="role-selection-heading"
              className="max-w-2xl mx-auto py-8 sm:py-14"
            >
              <div className="bg-white/90 backdrop-blur-md border border-[#E2E8F0] rounded-3xl shadow-[0_20px_60px_-20px_rgba(15,23,42,0.12)] p-7 sm:p-10 text-center space-y-8">
                <div className="space-y-2.5">
                  <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold uppercase tracking-[0.16em] text-[#0A4DA2]">
                    Welcome to iSkolarium
                  </span>
                  <h1
                    id="role-selection-heading"
                    className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]"
                  >
                    I am a...
                  </h1>
                  <p className="text-sm text-[#64748B]">
                    Pick your role to enter your workspace.
                  </p>
                </div>

                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5"
                  role="radiogroup"
                  aria-label="Account role options"
                >
                  {/* STUDENT CARD */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedRole === "STUDENT"}
                    onClick={() => setSelectedRole("STUDENT")}
                    className={`group relative overflow-hidden rounded-2xl border-2 px-6 py-8 flex flex-col items-center justify-center gap-4 transition-all duration-200 cursor-pointer hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-[#0A4DA2] focus-visible:outline-offset-2 ${
                      selectedRole === "STUDENT"
                        ? "border-[#0A4DA2] bg-gradient-to-b from-[#EFF6FF]/90 to-white shadow-[0_12px_30px_-10px_rgba(10,77,162,0.28)]"
                        : "border-[#E2E8F0] bg-white hover:border-[#93C5FD] hover:shadow-md"
                    }`}
                  >
                    <div
                      className={`absolute inset-x-0 top-0 h-1.5 transition-opacity ${
                        selectedRole === "STUDENT"
                          ? "bg-gradient-to-r from-[#0A4DA2] to-[#3B82F6] opacity-100"
                          : "bg-[#BFDBFE] opacity-0 group-hover:opacity-100"
                      }`}
                    />

                    <span
                      className={`absolute top-3.5 right-3.5 w-6 h-6 rounded-full border flex items-center justify-center transition-all ${
                        selectedRole === "STUDENT"
                          ? "bg-[#0A4DA2] border-[#0A4DA2] text-white scale-100"
                          : "bg-white border-[#CBD5E1] text-transparent scale-90"
                      }`}
                      aria-hidden="true"
                    >
                      <CheckIcon className="w-3.5 h-3.5" />
                    </span>

                    <div
                      className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
                        selectedRole === "STUDENT"
                          ? "bg-[#0A4DA2] text-white shadow-md shadow-[#0A4DA2]/25"
                          : "bg-[#EFF6FF] text-[#0A4DA2] border border-[#DBEAFE]"
                      }`}
                    >
                      <StudentIcon className="w-8 h-8 text-current" />
                    </div>

                    <div className="space-y-1">
                      <span className="block text-lg font-extrabold tracking-wide text-[#0F172A]">
                        STUDENT
                      </span>
                      <span className="block text-xs text-[#64748B] leading-relaxed">
                        Find and track scholarships matched to you
                      </span>
                    </div>
                  </button>

                  {/* PROVIDER CARD */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedRole === "PROVIDER"}
                    onClick={() => setSelectedRole("PROVIDER")}
                    className={`group relative overflow-hidden rounded-2xl border-2 px-6 py-8 flex flex-col items-center justify-center gap-4 transition-all duration-200 cursor-pointer hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-[#D97706] focus-visible:outline-offset-2 ${
                      selectedRole === "PROVIDER"
                        ? "border-[#D97706] bg-gradient-to-b from-[#FFFBEB]/95 to-white shadow-[0_12px_30px_-10px_rgba(217,119,6,0.28)]"
                        : "border-[#E2E8F0] bg-white hover:border-[#FCD34D] hover:shadow-md"
                    }`}
                  >
                    <div
                      className={`absolute inset-x-0 top-0 h-1.5 transition-opacity ${
                        selectedRole === "PROVIDER"
                          ? "bg-gradient-to-r from-[#D97706] to-[#F59E0B] opacity-100"
                          : "bg-[#FDE68A] opacity-0 group-hover:opacity-100"
                      }`}
                    />

                    <span
                      className={`absolute top-3.5 right-3.5 w-6 h-6 rounded-full border flex items-center justify-center transition-all ${
                        selectedRole === "PROVIDER"
                          ? "bg-[#D97706] border-[#D97706] text-white scale-100"
                          : "bg-white border-[#CBD5E1] text-transparent scale-90"
                      }`}
                      aria-hidden="true"
                    >
                      <CheckIcon className="w-3.5 h-3.5" />
                    </span>

                    <div
                      className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
                        selectedRole === "PROVIDER"
                          ? "bg-[#D97706] text-white shadow-md shadow-[#D97706]/25"
                          : "bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A]"
                      }`}
                    >
                      <GraduationCapIcon className="w-8 h-8 text-current" />
                    </div>

                    <div className="space-y-1">
                      <span className="block text-lg font-extrabold tracking-wide text-[#0F172A]">
                        PROVIDER
                      </span>
                      <span className="block text-xs text-[#64748B] leading-relaxed">
                        Publish grants and manage verified scholars
                      </span>
                    </div>
                  </button>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setServerError("");
                      setStep(selectedRole === "STUDENT" ? "student-profile" : "provider-verify");
                    }}
                    className={`w-full sm:w-auto min-w-[260px] px-8 py-3.5 rounded-full text-white text-sm font-bold tracking-wide shadow-md transition-all cursor-pointer ${
                      selectedRole === "STUDENT"
                        ? "bg-[#0A4DA2] hover:bg-[#083D82] shadow-[#0A4DA2]/25"
                        : "bg-[#D97706] hover:bg-[#B45309] shadow-[#D97706]/25"
                    }`}
                  >
                    {selectedRole === "STUDENT" ? "Continue as Student →" : "Continue as Provider →"}
                  </button>
                </div>
              </div>
            </section>
          ) : step === "student-profile" ? (
            /* Step 02: Scholar Quick Academic Profile */
            <section aria-labelledby="student-profile-heading" className="max-w-2xl">
              <div className="surface-card p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] flex items-center justify-center shrink-0">
                      <StudentIcon className="w-5 h-5 text-current" />
                    </div>
                    <div>
                      <h2
                        id="student-profile-heading"
                        className="text-lg font-bold text-[#0F172A]"
                      >
                        Academic Profile (Unlocks Match %)
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Used only to rank eligible Philippine scholarships and calculate your match score.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setServerError("");
                      setStep("choose");
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#334155] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <ChevronLeftIcon className="w-3.5 h-3.5" />
                    Change Role
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleStudentSubmit(false);
                  }}
                  className="space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="onb-gwa" className="block text-xs font-bold text-[#0F172A] mb-1">
                        Current GWA / Average
                      </label>
                      <span className="block text-[11px] text-[#64748B] mb-1.5">
                        1.00–5.00 college scale or 75–100%
                      </span>
                      <input
                        id="onb-gwa"
                        type="number"
                        step="0.01"
                        min="1"
                        max="100"
                        value={gwa}
                        onChange={(e) => setGwa(e.target.value)}
                        placeholder="e.g. 1.75 or 92"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A4DA2]"
                      />
                    </div>

                    <div>
                      <label htmlFor="onb-income" className="block text-xs font-bold text-[#0F172A] mb-1">
                        Household Income Tier
                      </label>
                      <span className="block text-[11px] text-[#64748B] mb-1.5">
                        Used for need-based grant eligibility
                      </span>
                      <select
                        id="onb-income"
                        value={incomeBracket}
                        onChange={(e) => setIncomeBracket(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                      >
                        <option value="">Select income tier...</option>
                        <option value="LOW">Low Income (Under ₱250k/yr)</option>
                        <option value="MIDDLE">Middle Income (₱250k – ₱700k/yr)</option>
                        <option value="HIGH">High / Open (Above ₱700k/yr)</option>
                      </select>
                    </div>
                  </div>
<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="onb-age" className="block text-xs font-bold text-[#0F172A] mb-1">
                        Age
                      </label>
                      <input
                        id="onb-age"
                        type="number"
                        min={13}
                        max={99}
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="e.g. 20"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A4DA2]"
                      />
                    </div>

                    <PhAcademicFields
                      program={program}
                      onProgramChange={setProgram}
                      university={university}
                      onUniversityChange={setUniversity}
                      idPrefix="onb-acad"
                    />

                    <PhResidencyCascade
                      city={city}
                      onCityChange={setCity}
                      region={region}
                      province={province}
                      onRegionChange={setRegion}
                      onProvinceChange={setProvince}
                      idPrefix="onb-res"
                    />
                  </div>

                  <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleStudentSubmit(true)}
                      className="px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                    >
                      Skip for now, browse general feed
                    </button>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-3 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      {submitting ? "Unlocking Your Feed..." : "Save & Unlock Match % →"}
                    </button>
                  </div>
                </form>
              </div>
            </section>
          ) : (
            /* Step 02: Provider Organization & Verification Form */
            <section aria-labelledby="provider-verify-heading" className="max-w-2xl">
              <div className="surface-card p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] border border-[#FDE047] text-[#D97706] flex items-center justify-center shrink-0">
                      <ShieldCheckIcon className="w-5 h-5 text-current" />
                    </div>
                    <div>
                      <h2
                        id="provider-verify-heading"
                        className="text-lg font-bold text-[#0F172A]"
                      >
                        Organization Verification
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Reviewed by Iskolarium administrators before live publishing is unlocked.
                      </p>
                    </div>
                  </div>

                  {!isResubmittingRejected && (
                    <button
                      type="button"
                      onClick={() => {
                        setServerError("");
                        setStep("choose");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#334155] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <ChevronLeftIcon className="w-3.5 h-3.5" />
                      Change Role
                    </button>
                  )}
                </div>

                <form ref={formRef} onSubmit={handleProviderSubmit} noValidate className="space-y-5">
                  {/* Organization Name */}
                  <div>
                    <label
                      htmlFor={orgNameId}
                      className="block text-xs font-bold text-[#0F172A] mb-1"
                    >
                      Organization / Institution Name{" "}
                      <span className="text-[#E8453C]" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <span id={orgNameHintId} className="block text-xs text-[#64748B] mb-2">
                      Full registered name (e.g., CHED Regional Office, DOST-SEI, Metrobank Foundation).
                    </span>
                    <input
                      id={orgNameId}
                      name="organizationName"
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      autoComplete="organization"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="e.g. Commission on Higher Education (CHED)"
                      aria-describedby={orgNameHintId}
                      data-hint={orgNameHintId}
                      data-error={orgNameErrorId}
                      className="field-control w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A4DA2]"
                    />
                    <div id={orgNameErrorId} className="field-error-msg">
                      <span role="img" aria-label="Error">
                        ⚠
                      </span>
                      <span>Enter an organization name (at least 2 characters).</span>
                    </div>
                  </div>

                  {/* Organization Type */}
                  <div>
                    <label
                      htmlFor={orgTypeId}
                      className="block text-xs font-bold text-[#0F172A] mb-1"
                    >
                      Organization Type{" "}
                      <span className="text-[#E8453C]" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <span id={orgTypeHintId} className="block text-xs text-[#64748B] mb-2">
                      Select the category that best describes your granting institution.
                    </span>
                    <select
                      id={orgTypeId}
                      name="organizationType"
                      required
                      value={organizationType}
                      onChange={(e) => setOrganizationType(e.target.value)}
                      aria-describedby={orgTypeHintId}
                      data-hint={orgTypeHintId}
                      data-error={orgTypeErrorId}
                      className="field-control w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                    >
                      <option value="">Choose organization type...</option>
                      {ORG_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                    <div id={orgTypeErrorId} className="field-error-msg">
                      <span role="img" aria-label="Error">
                        ⚠
                      </span>
                      <span>Please choose an organization type from the list.</span>
                    </div>
                  </div>

                  {/* Official Website URL */}
                  <div>
                    <label
                      htmlFor={websiteId}
                      className="block text-xs font-bold text-[#0F172A] mb-1"
                    >
                      Official Website URL{" "}
                      <span className="text-[#E8453C]" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <span id={websiteHintId} className="block text-xs text-[#64748B] mb-2">
                      Format: https://example.org (official school, LGU, agency, or foundation domain).
                    </span>
                    <input
                      id={websiteId}
                      name="officialWebsiteUrl"
                      type="url"
                      required
                      autoComplete="url"
                      value={officialWebsiteUrl}
                      onChange={(e) => setOfficialWebsiteUrl(e.target.value)}
                      placeholder="https://ched.gov.ph"
                      aria-describedby={websiteHintId}
                      data-hint={websiteHintId}
                      data-error={websiteErrorId}
                      className="field-control w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A4DA2]"
                    />
                    <div id={websiteErrorId} className="field-error-msg">
                      <span role="img" aria-label="Error">
                        ⚠
                      </span>
                      <span>Enter a full website URL starting with https:// or http://.</span>
                    </div>
                  </div>

                  {/* Verification Proof URL (Optional) */}
                  <div>
                    <label
                      htmlFor={proofId}
                      className="block text-xs font-bold text-[#0F172A] mb-1"
                    >
                      Verification Proof / Accreditation Link{" "}
                      <span className="text-[#64748B] font-medium">(Optional)</span>
                    </label>
                    <span id={proofHintId} className="block text-xs text-[#64748B] mb-2">
                      Link to your SEC/CHED/DepEd listing, official bulletin, or public PDF charter.
                    </span>
                    <input
                      id={proofId}
                      name="verificationProofUrl"
                      type="url"
                      value={verificationProofUrl}
                      onChange={(e) => setVerificationProofUrl(e.target.value)}
                      placeholder="https://example.org/accreditation.pdf"
                      aria-describedby={proofHintId}
                      data-hint={proofHintId}
                      data-error={proofErrorId}
                      className="field-control w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A4DA2]"
                    />
                    <div id={proofErrorId} className="field-error-msg">
                      <span role="img" aria-label="Error">
                        ⚠
                      </span>
                      <span>Enter a valid link starting with https:// or http://, or leave blank.</span>
                    </div>
                  </div>

                  {/* Info Callout */}
                  <div className="p-4 rounded-xl bg-[#FEF9C3] border border-[#FDE047] text-xs text-[#854D0E] leading-relaxed">
                    <strong>What happens next:</strong> You will enter the{" "}
                    <strong>Provider Portal</strong> right away with{" "}
                    <span className="font-bold">PENDING</span> status. While pending, you can
                    draft grants and prepare Official GCs; once verified by Admin, your grants
                    publish straight to the live feed.
                  </div>

                  <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3">
                    {!isResubmittingRejected && (
                      <button
                        type="button"
                        onClick={() => setStep("choose")}
                        className="px-5 py-2.5 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#334155] transition-colors cursor-pointer"
                      >
                        Back
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-3 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      {submitting
                        ? "Submitting Verification..."
                        : "Submit & Enter Provider Portal →"}
                    </button>
                  </div>
                </form>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
