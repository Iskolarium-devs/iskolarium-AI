"use client";

import { PhAcademicFields, PhResidencyCascade } from "@/components/common/PhLocationAndAcademicFields";

import React, { useEffect, useId, useRef, useState } from "react";
import { ShieldCheckIcon } from "@/components/OutlineIcons";

export interface ProviderScholarshipRecord {
  id: string;
  title: string;
  provider: string;
  description: string;
  awardAmount: string | null;
  benefitType?: string | null;
  institutionType?: string | null;
  schoolName?: string | null;
  isSponsored?: boolean;
  sponsoredUntil?: string | null;
  sponsorTagline?: string | null;
  deadlineDate: string | null;
  applicationLink: string;
  sourceUrl: string | null;
  status: string;
  viewsCount: number;
  isArchived: boolean;
  createdAt: string;
  applicationMode?: string;
  requiredDocuments?: string[] | unknown;
  customQuestions?: string[] | unknown;
  linkedGroupId?: string | null;
  linkedGroup?: {
    id: string;
    name: string;
  } | null;
  criteria: {
    minGwa: number | null;
    targetUniversity: string | null;
    targetProgram: string | null;
    targetCity: string | null;
    maxIncomeBracket: string | null;
  } | null;
  _count?: {
    trackers: number;
    reminders: number;
    applications?: number;
  };
}

export interface OfficialGroupOption {
  id: string;
  name: string;
}

interface ProviderScholarshipModalProps {
  open: boolean;
  isVerified: boolean;
  providerTier?: string;
  annualExpiresAt?: string | null;
  campaignCredits?: number;
  officialGroups?: OfficialGroupOption[];
  initialItem: ProviderScholarshipRecord | null;
  onClose: () => void;
  onSaved: () => void;
  onOpenBilling?: (targetScholarshipId?: string) => void;
}

const PRESET_DOCUMENTS = [
  "Certificate of Registration (COR)",
  "Latest Grade Slip / TOR",
  "Certificate of Indigency",
  "Barangay Residency Certificate",
  "Valid School / Government ID",
  "Income Tax Return (ITR)",
];

function parseStringList(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
}

export function ProviderScholarshipModal({
  open,
  isVerified,
  providerTier = "FREE",
  annualExpiresAt = null,
  campaignCredits = 0,
  officialGroups = [],
  initialItem,
  onClose,
  onSaved,
  onOpenBilling,
}: ProviderScholarshipModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleHeadingId = useId();
  const uid = useId();

  const [title, setTitle] = useState("");
  const [awardAmount, setAwardAmount] = useState("");
  const [benefitType, setBenefitType] = useState("BOTH");
  const [institutionType, setInstitutionType] = useState("GENERAL");
  const [schoolName, setSchoolName] = useState("");
  const [isSponsored, setIsSponsored] = useState(false);
  const [sponsoredUntil, setSponsoredUntil] = useState("");
  const [sponsorTagline, setSponsorTagline] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [applicationLink, setApplicationLink] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [description, setDescription] = useState("");
  const [minGwa, setMinGwa] = useState("");
  const [maxIncomeBracket, setMaxIncomeBracket] = useState("Any");
  const [targetProgram, setTargetProgram] = useState("");
  const [targetUniversity, setTargetUniversity] = useState("");
  const [targetCity, setTargetCity] = useState("");
  const [publishLive, setPublishLive] = useState(isVerified);

  // Direct-Apply Builder fields
  const [directInApp, setDirectInApp] = useState(false);
  const [selectedDocs, setSelectedDocs] = useState<string[]>([
    "Certificate of Registration (COR)",
    "Latest Grade Slip / TOR",
  ]);
  const [customDocInput, setCustomDocInput] = useState("");
  const [customQuestions, setCustomQuestions] = useState<string[]>([]);
  const [newQuestionInput, setNewQuestionInput] = useState("");
  const [gcMode, setGcMode] = useState<"NONE" | "AUTO" | "EXISTING">("AUTO");
  const [linkedGroupId, setLinkedGroupId] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isAnnualActive =
    providerTier === "ANNUAL" &&
    (!annualExpiresAt || new Date(annualExpiresAt).getTime() > Date.now());
  const alreadyDirect = initialItem?.applicationMode === "DIRECT_IN_APP";
  const canUnlockDirect = isVerified && (isAnnualActive || alreadyDirect || campaignCredits >= 1);

  // Sync open prop with native <dialog>.showModal() / .close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      if (initialItem) {
        setTitle(initialItem.title);
        setAwardAmount(initialItem.awardAmount ?? "");
        setBenefitType(initialItem.benefitType || "BOTH");
        setInstitutionType(initialItem.institutionType || "GENERAL");
        setSchoolName(initialItem.schoolName ?? "");
        setIsSponsored(Boolean(initialItem.isSponsored));
        setSponsoredUntil(initialItem.sponsoredUntil ? new Date(initialItem.sponsoredUntil).toISOString().slice(0, 10) : "");
        setSponsorTagline(initialItem.sponsorTagline ?? "");
        setDeadlineDate(
          initialItem.deadlineDate
            ? new Date(initialItem.deadlineDate).toISOString().slice(0, 10)
            : ""
        );
        setApplicationLink(initialItem.applicationLink);
        setSourceUrl(initialItem.sourceUrl ?? "");
        setDescription(initialItem.description);
        setMinGwa(
          initialItem.criteria?.minGwa != null
            ? String(initialItem.criteria.minGwa)
            : ""
        );
        setMaxIncomeBracket(initialItem.criteria?.maxIncomeBracket || "Any");
        setTargetProgram(initialItem.criteria?.targetProgram ?? "");
        setTargetUniversity(initialItem.criteria?.targetUniversity ?? "");
        setTargetCity(initialItem.criteria?.targetCity ?? "");
        setPublishLive(isVerified ? initialItem.status === "PUBLISHED" : false);

        const isDirect = initialItem.applicationMode === "DIRECT_IN_APP";
        setDirectInApp(isDirect);
        const existingDocs = parseStringList(initialItem.requiredDocuments);
        setSelectedDocs(
          existingDocs.length > 0
            ? existingDocs
            : ["Certificate of Registration (COR)", "Latest Grade Slip / TOR"]
        );
        setCustomQuestions(parseStringList(initialItem.customQuestions).slice(0, 3));
        if (initialItem.linkedGroupId) {
          setGcMode("EXISTING");
          setLinkedGroupId(initialItem.linkedGroupId);
        } else {
          setGcMode(officialGroups[0]?.id ? "NONE" : "AUTO");
          setLinkedGroupId(officialGroups[0]?.id ?? "");
        }
      } else {
        setTitle("");
        setAwardAmount("");
        setBenefitType("BOTH");
        setInstitutionType("GENERAL");
        setSchoolName("");
        setIsSponsored(false);
        setSponsoredUntil("");
        setSponsorTagline("");
        setDeadlineDate("");
        setApplicationLink("");
        setSourceUrl("");
        setDescription("");
        setMinGwa("");
        setMaxIncomeBracket("Any");
        setTargetProgram("");
        setTargetUniversity("");
        setTargetCity("");
        setPublishLive(isVerified);

        setDirectInApp(false);
        setSelectedDocs([
          "Certificate of Registration (COR)",
          "Latest Grade Slip / TOR",
        ]);
        setCustomQuestions([]);
        setGcMode("AUTO");
        setLinkedGroupId(officialGroups[0]?.id ?? "");
      }
      setCustomDocInput("");
      setNewQuestionInput("");
      setError("");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialItem, isVerified, officialGroups]);

  const toggleDoc = (docLabel: string) => {
    setSelectedDocs((prev) =>
      prev.includes(docLabel)
        ? prev.filter((item) => item !== docLabel)
        : [...prev, docLabel]
    );
  };

  const handleAddCustomDoc = () => {
    const trimmed = customDocInput.trim();
    if (!trimmed) return;
    if (!selectedDocs.includes(trimmed) && selectedDocs.length < 10) {
      setSelectedDocs((prev) => [...prev, trimmed]);
    }
    setCustomDocInput("");
  };

  const handleAddQuestion = () => {
    const trimmed = newQuestionInput.trim();
    if (!trimmed || customQuestions.length >= 3) return;
    setCustomQuestions((prev) => [...prev, trimmed]);
    setNewQuestionInput("");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const form = e.currentTarget;
    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector<HTMLElement>(":invalid");
      firstInvalid?.focus();
      setError("Please fill out all required fields with valid values.");
      return;
    }

    if (directInApp && !canUnlockDirect) {
      setError(
        "Direct In-App Applications require 1 Campaign Credit or an Annual Partner subscription."
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        awardAmount: awardAmount.trim() || null,
        benefitType,
        institutionType,
        schoolName: institutionType === "SCHOOL" ? (schoolName.trim() || null) : null,
        isSponsored: isVerified ? isSponsored : false,
        sponsoredUntil: isVerified && isSponsored ? (sponsoredUntil || null) : null,
        sponsorTagline: isVerified && isSponsored ? (sponsorTagline.trim() || null) : null,
        deadlineDate: deadlineDate || null,
        applicationLink: applicationLink.trim(),
        sourceUrl: sourceUrl.trim() || null,
        description: description.trim(),
        status: isVerified && publishLive ? "PUBLISHED" : "DRAFT",
        applicationMode: directInApp ? "DIRECT_IN_APP" : "EXTERNAL_URL",
        requiredDocuments: directInApp ? selectedDocs : [],
        customQuestions: directInApp ? customQuestions.slice(0, 3) : [],
        autoCreateGc: directInApp && gcMode === "AUTO",
        linkedGroupId:
          directInApp && gcMode === "EXISTING" ? linkedGroupId || null : null,
        criteria: {
          minGwa: minGwa.trim() ? parseFloat(minGwa.trim()) : null,
          maxIncomeBracket: maxIncomeBracket === "Any" ? null : maxIncomeBracket,
          targetProgram: targetProgram.trim() || null,
          targetUniversity: targetUniversity.trim() || null,
          targetCity: targetCity.trim() || null,
        },
      };

      const url = initialItem
        ? `/api/provider/scholarships/${initialItem.id}`
        : "/api/provider/scholarships";
      const method = initialItem ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to save scholarship.");
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save scholarship.");
    } finally {
      setSaving(false);
    }
  };

  const extraDocs = selectedDocs.filter((d) => !PRESET_DOCUMENTS.includes(d));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleHeadingId}
      onClose={onClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="m-auto w-[min(94vw,46rem)] max-h-[90dvh] rounded-2xl border border-[#E2E8F0] bg-white p-0 text-[#0F172A] shadow-xl overflow-hidden"
    >
      <div className="max-h-[90dvh] overflow-y-auto overscroll-contain p-6 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] mb-2">
              {initialItem ? "Edit Grant" : "New Grant"}
            </span>
            <h1 id={titleHeadingId} className="text-xl font-bold text-[#0F172A]">
              {initialItem ? "Edit Scholarship Program" : "Create Scholarship Program"}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center text-base font-bold cursor-pointer shrink-0"
          >
            ×
          </button>
        </div>

        {!isVerified && (
          <div className="p-3.5 rounded-xl bg-[#FEF9C3] border border-[#FDE047] text-xs text-[#854D0E] leading-relaxed">
            <strong>Verification Pending:</strong> Grants saved now are stored as{" "}
            <strong>DRAFT</strong>. Once an Iskolarium admin verifies your organization, you can
            publish directly to the live feed with one click.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor={`${uid}-title`}
              className="block text-xs font-bold text-[#0F172A] mb-1"
            >
              Scholarship Title <span className="text-[#E8453C]">*</span>
            </label>
            <input
              id={`${uid}-title`}
              type="text"
              required
              minLength={3}
              maxLength={140}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. CHED Merit Scholarship Program (CMSP) 2026"
              className="field-control w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0A4DA2]"
            />
            <div className="field-error-msg">Enter a scholarship title (min 3 characters).</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={`${uid}-award`}
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                Award / Grant Coverage
              </label>
              <input
                id={`${uid}-award`}
                type="text"
                value={awardAmount}
                onChange={(e) => setAwardAmount(e.target.value)}
                placeholder="e.g. Full Tuition + ₱7,000/mo stipend"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0A4DA2]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor={`${uid}-benefit-type`} className="block text-xs font-semibold text-[#334155]">
                  Benefit Type
                </label>
                <select
                  id={`${uid}-benefit-type`}
                  value={benefitType}
                  onChange={(e) => setBenefitType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0A4DA2]"
                >
                  <option value="BOTH">Cash + Tuition Discount</option>
                  <option value="CASH_ALLOWANCE">Cash / Stipend Only</option>
                  <option value="TUITION_DISCOUNT">Tuition Discount Only</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor={`${uid}-institution-type`} className="block text-xs font-semibold text-[#334155]">
                  Provider / Institution Type
                </label>
                <select
                  id={`${uid}-institution-type`}
                  value={institutionType}
                  onChange={(e) => setInstitutionType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0A4DA2]"
                >
                  <option value="GENERAL">General / Other</option>
                  <option value="SCHOOL">College / University (School Grant)</option>
                  <option value="GOVERNMENT">Government / LGU</option>
                  <option value="NGO">NGO / Foundation</option>
                  <option value="CORPORATE">Corporate</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSponsored}
                  disabled={!isVerified}
                  onChange={(e) => setIsSponsored(e.target.checked)}
                  className="mt-0.5 rounded border-[#D97706] text-[#D97706] focus:ring-[#D97706]"
                />
                <span className="text-xs text-[#78350F]">
                  <strong className="block font-semibold text-[#92400E]">
                    Feature in Sponsored Partner Spotlight (Ad Slot)
                  </strong>
                  Pin this scholarship in the dedicated Featured Partner banner at the top of the student feed.
                </span>
              </label>
              {isSponsored && isVerified && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="space-y-1">
                    <label htmlFor={`${uid}-sponsor-tagline`} className="block text-[11px] font-semibold text-[#92400E]">
                      Spotlight Tagline (optional)
                    </label>
                    <input
                      id={`${uid}-sponsor-tagline`}
                      type="text"
                      maxLength={140}
                      value={sponsorTagline}
                      onChange={(e) => setSponsorTagline(e.target.value)}
                      placeholder="e.g. Fast-track slots open for STEM scholars"
                      className="w-full px-3 py-2 rounded-lg border border-[#FCD34D] text-xs bg-white focus:outline-none focus:border-[#D97706]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor={`${uid}-sponsor-until`} className="block text-[11px] font-semibold text-[#92400E]">
                      Run Spotlight Until (optional)
                    </label>
                    <input
                      id={`${uid}-sponsor-until`}
                      type="date"
                      value={sponsoredUntil}
                      onChange={(e) => setSponsoredUntil(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#FCD34D] text-xs bg-white focus:outline-none focus:border-[#D97706]"
                    />
                  </div>
                </div>
              )}
            </div>

            {institutionType === "SCHOOL" && (
              <div className="space-y-1.5">
                <label htmlFor={`${uid}-school-name`} className="block text-xs font-semibold text-[#334155]">
                  School / University Name
                </label>
                <input
                  id={`${uid}-school-name`}
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="e.g. Batangas State University, UP, DLSU"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor={`${uid}-deadline`}
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                Application Deadline
              </label>
              <input
                id={`${uid}-deadline`}
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0A4DA2] tabular-nums-strict"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={`${uid}-apply-link`}
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                External Portal URL{" "}
                {directInApp ? (
                  <span className="text-[#64748B] font-normal">(Optional fallback)</span>
                ) : (
                  <span className="text-[#E8453C]">*</span>
                )}
              </label>
              <span className="block text-[11px] text-[#64748B] mb-1.5">
                Format: https://...
              </span>
              <input
                id={`${uid}-apply-link`}
                type="url"
                required={!directInApp}
                value={applicationLink}
                onChange={(e) => setApplicationLink(e.target.value)}
                placeholder="https://portal.example.org/apply"
                className="field-control w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0A4DA2]"
              />
              <div className="field-error-msg">Enter a valid application URL.</div>
            </div>

            <div>
              <label
                htmlFor={`${uid}-source-url`}
                className="block text-xs font-bold text-[#0F172A] mb-1"
              >
                Official Bulletin URL <span className="text-[#64748B] font-normal">(Optional)</span>
              </label>
              <span className="block text-[11px] text-[#64748B] mb-1.5">
                Enables the AUTO-UPDATED verified badge.
              </span>
              <input
                id={`${uid}-source-url`}
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://example.org/memo-2026"
                className="field-control w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0A4DA2]"
              />
              <div className="field-error-msg">Enter a valid URL or leave blank.</div>
            </div>
          </div>

          <div>
            <label
              htmlFor={`${uid}-description`}
              className="block text-xs font-bold text-[#0F172A] mb-1"
            >
              Description &amp; Documentary Requirements{" "}
              <span className="text-[#E8453C]">*</span>
            </label>
            <textarea
              id={`${uid}-description`}
              required
              minLength={10}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize eligibility, benefits, and required documents..."
              className="field-control w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0A4DA2] resize-y"
            />
            <div className="field-error-msg">Provide at least 10 characters of description.</div>
          </div>

          {/* Direct In-App Applications & Official GC Builder */}
          <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={directInApp}
                  disabled={!isVerified || (!canUnlockDirect && !directInApp)}
                  onChange={(e) => setDirectInApp(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#0A4DA2] cursor-pointer"
                />
                <span className="text-xs text-[#0F172A]">
                  <strong className="block text-[#0A4DA2] font-bold">
                    Enable Direct In-App Applications &amp; Gatekeeper ATS
                  </strong>
                  <span className="text-[11px] text-[#475569] block tabular-nums-strict">
                    {alreadyDirect
                      ? "Unlocked on this scholarship."
                      : isAnnualActive
                        ? "Included with your Annual Partner plan."
                        : campaignCredits >= 1
                          ? `Uses 1 Campaign Credit (Available: ${campaignCredits}).`
                          : "Requires 1 Campaign Credit (₱3,500) or Annual Partner plan."}
                  </span>
                </span>
              </label>

              {!alreadyDirect && !isAnnualActive && campaignCredits < 1 && onOpenBilling && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBilling(initialItem?.id);
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white text-[11px] font-bold cursor-pointer shrink-0 self-start sm:self-center"
                >
                  Buy Pass (₱3,500)
                </button>
              )}
            </div>

            {directInApp && (
              <div className="pt-3 border-t border-[#BFDBFE] space-y-4 bg-white rounded-xl p-4 border">
                {/* Required Documents */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#0F172A]">
                    Required Cloud Document Links (Google Drive / OneDrive)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[...PRESET_DOCUMENTS, ...extraDocs].map((docLabel) => (
                      <label
                        key={docLabel}
                        className="flex items-center gap-2 p-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#0F172A] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedDocs.includes(docLabel)}
                          onChange={() => toggleDoc(docLabel)}
                          className="w-3.5 h-3.5 accent-[#0A4DA2]"
                        />
                        <span className="truncate">{docLabel}</span>
                      </label>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      aria-label="Add custom required document"
                      value={customDocInput}
                      onChange={(e) => setCustomDocInput(e.target.value)}
                      placeholder="Add custom document (e.g. Portfolio PDF link)..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs focus:outline-none focus:border-[#0A4DA2]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomDoc}
                      className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold cursor-pointer"
                    >
                      + Add Doc
                    </button>
                  </div>
                </div>

                {/* Custom Screening Questions (up to 3) */}
                <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  <p className="text-xs font-bold text-[#0F172A] tabular-nums-strict">
                    Custom Screening Questions ({customQuestions.length}/3)
                  </p>
                  {customQuestions.map((q, idx) => (
                    <div
                      key={`${q}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs"
                    >
                      <span className="text-[#0F172A] flex-1">{q}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomQuestions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[11px] font-bold text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  {customQuestions.length < 3 && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        aria-label="Add screening question"
                        value={newQuestionInput}
                        onChange={(e) => setNewQuestionInput(e.target.value)}
                        placeholder="e.g. Why are you pursuing this degree program?"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs focus:outline-none focus:border-[#0A4DA2]"
                      />
                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold cursor-pointer"
                      >
                        + Add Question
                      </button>
                    </div>
                  )}
                </div>

                {/* Linked Official Scholar GC */}
                <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  <label
                    htmlFor={`${uid}-gc-mode`}
                    className="block text-xs font-bold text-[#0F172A]"
                  >
                    Linked Official Scholar GC (Auto-enrolls ACCEPTED scholars)
                  </label>
                  <select
                    id={`${uid}-gc-mode`}
                    value={gcMode}
                    onChange={(e) =>
                      setGcMode(e.target.value as "NONE" | "AUTO" | "EXISTING")
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs focus:outline-none focus:border-[#0A4DA2]"
                  >
                    <option value="AUTO">
                      Auto-create Official Scholar GC for this grant
                    </option>
                    {officialGroups.length > 0 && (
                      <option value="EXISTING">Link an existing Official GC</option>
                    )}
                    <option value="NONE">Do not link a GC right now</option>
                  </select>

                  {gcMode === "EXISTING" && officialGroups.length > 0 && (
                    <select
                      aria-label="Select existing Official Scholar GC"
                      value={linkedGroupId}
                      onChange={(e) => setLinkedGroupId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs focus:outline-none focus:border-[#0A4DA2]"
                    >
                      {officialGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Match Criteria Box */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0A4DA2]">
                Hybrid Matching Criteria
              </h2>
              <span className="text-[11px] text-[#64748B]">
                Powers 60% GWA + 40% Income score
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={`${uid}-gwa`}
                  className="block text-[11px] font-semibold text-[#334155] mb-1"
                >
                  Max / Min GWA Cutoff (1.00–5.00 PH scale)
                </label>
                <input
                  id={`${uid}-gwa`}
                  type="number"
                  step="0.01"
                  min="1"
                  max="100"
                  value={minGwa}
                  onChange={(e) => setMinGwa(e.target.value)}
                  placeholder="e.g. 1.75 (blank = no cutoff)"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs focus:outline-none focus:border-[#0A4DA2] tabular-nums-strict"
                />
              </div>

              <div>
                <label
                  htmlFor={`${uid}-income`}
                  className="block text-[11px] font-semibold text-[#334155] mb-1"
                >
                  Target Family Income Tier
                </label>
                <select
                  id={`${uid}-income`}
                  value={maxIncomeBracket}
                  onChange={(e) => setMaxIncomeBracket(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs focus:outline-none focus:border-[#0A4DA2]"
                >
                  <option value="Any">Any Income Tier</option>
                  <option value="LOW">LOW Income Priority</option>
                  <option value="MIDDLE">MIDDLE &amp; Low Income</option>
                  <option value="HIGH">All Tiers (High Ceiling)</option>
                </select>
              </div>

              <PhAcademicFields
                program={targetProgram}
                onProgramChange={setTargetProgram}
                university={targetUniversity}
                onUniversityChange={setTargetUniversity}
                allowAny
                compact
                idPrefix={`${uid}-crit`}
              />
              <PhResidencyCascade
                city={targetCity}
                onCityChange={setTargetCity}
                allowAny
                compact
                idPrefix={`${uid}-res`}
              />
            </div>
          </div>

          {isVerified && (
            <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] cursor-pointer">
              <input
                type="checkbox"
                checked={publishLive}
                onChange={(e) => setPublishLive(e.target.checked)}
                className="w-4 h-4 accent-[#15803D] cursor-pointer"
              />
              <span className="flex-1 text-xs text-[#166534]">
                <strong className="inline-flex items-center gap-1">
                  <ShieldCheckIcon className="w-3.5 h-3.5" />
                  Publish directly to Live Predictive Feed
                </strong>
                <span className="block text-[11px] opacity-90">
                  Uncheck to save as a private Draft before announcing.
                </span>
              </span>
            </label>
          )}

          <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-5 py-2 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#475569] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-6 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {saving
                ? "Saving..."
                : initialItem
                  ? "Save Changes"
                  : isVerified && publishLive
                    ? "Publish Scholarship Live"
                    : "Save as Draft"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
