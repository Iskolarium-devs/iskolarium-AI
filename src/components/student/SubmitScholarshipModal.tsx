"use client";

import React, { useEffect, useRef, useState } from "react";
import { ShieldCheckIcon, CheckIcon, ArrowUpRightIcon } from "@/components/OutlineIcons";

interface SubmitScholarshipModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function SubmitScholarshipModal({
  open,
  onClose,
  onSubmitted,
}: SubmitScholarshipModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const step2Ref = useRef<HTMLDivElement | null>(null);

  const [rawText, setRawText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const [title, setTitle] = useState("");
  const [provider, setProvider] = useState("");
  const [description, setDescription] = useState("");
  const [requiredDocs, setRequiredDocs] = useState<string[]>([]);
  const [newDocInput, setNewDocInput] = useState("");
  const [awardAmount, setAwardAmount] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [applicationLink, setApplicationLink] = useState("");
  const [minGwa, setMinGwa] = useState("");
  const [maxIncomeBracket, setMaxIncomeBracket] = useState("");
  const [targetCity, setTargetCity] = useState("");
  const [targetUniversity, setTargetUniversity] = useState("");
  const [targetProgram, setTargetProgram] = useState("");
  const [confidenceScore, setConfidenceScore] = useState<number | null>(null);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!statusMessage || extracting) return;
    const timer = setTimeout(() => setStatusMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [statusMessage, extracting]);

  const resetForm = () => {
    setRawText("");
    setSourceUrl("");
    setImagePreview(null);
    setImageBase64(null);
    setMimeType(null);
    setStatusMessage("");
    setTitle("");
    setProvider("");
    setDescription("");
    setRequiredDocs([]);
    setNewDocInput("");
    setAwardAmount("");
    setDeadlineDate("");
    setApplicationLink("");
    setMinGwa("");
    setMaxIncomeBracket("");
    setTargetCity("");
    setTargetUniversity("");
    setTargetProgram("");
    setConfidenceScore(null);
    setTouched({});
    setSubmitError("");
    setSubmitSuccess("");
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSubmitError("Please upload an image file (PNG, JPG, or WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSubmitError("Please choose an image smaller than 5 MB.");
      return;
    }

    setSubmitError("");
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      setImagePreview(result);
      const commaIdx = result.indexOf(",");
      if (commaIdx !== -1) {
        setImageBase64(result.slice(commaIdx + 1));
        setMimeType(file.type);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAutoFill = async () => {
    if (!rawText.trim() && !imageBase64) {
      setSubmitError("Please upload a poster image or paste the announcement text first.");
      return;
    }

    setExtracting(true);
    setSubmitError("");
    setStatusMessage("Extracting information...");
    setTitle("");
    setProvider("");
    setDescription("");
    setRequiredDocs([]);
    setAwardAmount("");
    setDeadlineDate("");
    setApplicationLink("");
    setMinGwa("");
    setMaxIncomeBracket("");
    setTargetCity("");
    setTargetUniversity("");
    setTargetProgram("");

    try {
      const res = await fetch("/api/scholarships/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText,
          sourceUrl,
          imageBase64,
          mimeType,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setSubmitError(data.error || "Could not extract details automatically. Please fill them in below.");
        setStatusMessage("");
        return;
      }

      const ext = data.extracted || {};
      if (ext.title) setTitle(ext.title);
      if (ext.provider) setProvider(ext.provider);
      if (ext.description) setDescription(ext.description);
      if (Array.isArray(ext.requiredDocuments)) setRequiredDocs(ext.requiredDocuments);
      if (ext.awardAmount) setAwardAmount(ext.awardAmount);
      if (ext.deadlineDate) setDeadlineDate(ext.deadlineDate.slice(0, 10));
      if (ext.applicationLink) setApplicationLink(ext.applicationLink);
      if (ext.minGwa != null) setMinGwa(String(ext.minGwa));
      if (ext.maxIncomeBracket) setMaxIncomeBracket(ext.maxIncomeBracket);
      if (ext.targetCity) setTargetCity(ext.targetCity);
      if (ext.targetUniversity) setTargetUniversity(ext.targetUniversity);
      if (ext.targetProgram) setTargetProgram(ext.targetProgram);
      if (typeof ext.confidenceScore === "number") setConfidenceScore(ext.confidenceScore);

      setStatusMessage("Details filled in! Please review everything below before submitting.");
      setTimeout(() => step2Ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
    } catch {
      setSubmitError("Network error while reading details. Please try again.");
      setStatusMessage("");
    } finally {
      setExtracting(false);
    }
  };

  const handleAddDoc = () => {
    const trimmed = newDocInput.trim();
    if (!trimmed) return;
    if (!requiredDocs.includes(trimmed)) {
      setRequiredDocs((prev) => [...prev, trimmed]);
    }
    setNewDocInput("");
  };

  const handleRemoveDoc = (indexToRemove: number) => {
    setRequiredDocs((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const isSocialUrl = /facebook\.com|fb\.watch|instagram\.com|tiktok\.com/i.test(applicationLink);
  const titleInvalid = touched.title && !title.trim();
  const providerInvalid = touched.provider && !provider.trim();
  const linkInvalid = touched.applicationLink && Boolean(applicationLink.trim()) && isSocialUrl;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ title: true, provider: true, applicationLink: true });
    setSubmitError("");

    if (!title.trim() || !provider.trim()) {
      setSubmitError("Please fill in the Scholarship Title and Sponsor / Provider.");
      return;
    }

    if (isSocialUrl) {
      setSubmitError(
        "Please enter the direct application form or official portal link, not the social media post URL."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/scholarships/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          provider,
          description,
          requiredDocuments: requiredDocs,
          awardAmount: awardAmount || null,
          deadlineDate: deadlineDate || null,
          applicationLink,
          sourceUrl: sourceUrl || null,
          minGwa: minGwa ? parseFloat(minGwa) : null,
          maxIncomeBracket: maxIncomeBracket || null,
          targetCity: targetCity || null,
          targetUniversity: targetUniversity || null,
          targetProgram: targetProgram || null,
          confidenceScore,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setSubmitError(data.error || "Could not submit scholarship right now.");
        return;
      }

      setStatusMessage("");
      setSubmitSuccess(
        data.message || "Submitted! You'll earn +50 Iskolar Scout Points once verified."
      );
      onSubmitted?.();
    } catch {
      setSubmitError("Network error while submitting. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="submit-scholarship-title"
      data-lenis-prevent
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= e.clientY &&
          e.clientY <= rect.top + rect.height &&
          rect.left <= e.clientX &&
          e.clientX <= rect.left + rect.width;
        if (!inside) handleClose();
      }}
      className="fixed inset-0 m-auto p-0 rounded-2xl border border-[#E2E8F0] bg-white max-w-2xl w-[calc(100%-2rem)] max-h-[88vh] overflow-y-auto overscroll-contain z-50 text-[#0F172A] shadow-2xl backdrop:bg-[#0F172A]/50 backdrop:backdrop-blur-xs"
    >
      <div className="p-6 sm:p-8 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF9C3] border border-[#FDE047] text-[#854D0E] text-[11px] font-bold">
              <span>+50 Iskolar Scout Points on Verification</span>
            </div>
            <h2
              id="submit-scholarship-title"
              className="text-xl sm:text-2xl font-bold text-[#0F172A] text-balance"
            >
              Submit a Scholarship Tip
            </h2>
            <p className="text-xs sm:text-sm text-[#475569]">
              Upload a scholarship poster or paste the announcement text to auto-fill the form below.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center text-lg font-bold shrink-0 cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Sticky Top Notification Banner */}
        <div aria-live="polite" className="sticky top-2 z-20">
          {submitError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold flex items-center justify-between gap-3 shadow-md"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0" />
                <span>{submitError}</span>
              </div>
              <button
                type="button"
                onClick={() => setSubmitError("")}
                className="px-2 py-0.5 rounded-md hover:bg-[#FEE2E2] text-[#991B1B] font-bold shrink-0 cursor-pointer"
                aria-label="Dismiss message"
              >
                ×
              </button>
            </div>
          )}

          {!submitError && (extracting || statusMessage) && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 shadow-md transition-colors ${
                extracting
                  ? "bg-[#EFF6FF] border-[#93C5FD] text-[#0A4DA2]"
                  : "bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                {extracting ? (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0A4DA2] animate-ping shrink-0" />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-[#10B981] text-white flex items-center justify-center shrink-0">
                    <CheckIcon className="w-3 h-3 text-white" />
                  </span>
                )}
                <span>{extracting ? "Extracting information..." : statusMessage}</span>
              </div>
              {!extracting && (
                <button
                  type="button"
                  onClick={() => setStatusMessage("")}
                  className="px-2 py-0.5 rounded-md hover:bg-[#D1FAE5] text-[#065F46] font-bold shrink-0 cursor-pointer"
                  aria-label="Dismiss message"
                >
                  ×
                </button>
              )}
            </div>
          )}
        </div>

        {submitSuccess ? (
          <div className="p-6 rounded-2xl bg-[#ECFDF5] border border-[#6EE7B7] text-[#065F46] space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#10B981] text-white flex items-center justify-center shrink-0">
                <CheckIcon className="w-4 h-4 text-white" />
              </div>
              <h3 className="font-bold text-base">Scholarship Tip Submitted!</h3>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">{submitSuccess}</p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[40px] px-4 py-2 rounded-full bg-white border border-[#6EE7B7] text-[#065F46] text-xs font-semibold hover:bg-[#F0FDF4] cursor-pointer"
              >
                Submit Another
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[40px] px-5 py-2 rounded-full bg-[#065F46] text-white text-xs font-semibold hover:bg-[#047857] cursor-pointer"
              >
                Back to Feed
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {/* Step 1: Quick Auto-Fill */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFC] border border-[#BFDBFE] space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A4DA2] uppercase tracking-wider">
                  <ShieldCheckIcon className="w-4 h-4 text-current" />
                  <span>Step 1 · Quick Auto-Fill from Poster or Text</span>
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="tip-flyer-upload"
                    className="block text-xs font-semibold text-[#0F172A] mb-1"
                  >
                    Poster / Flyer Image (Optional)
                  </label>
                  <input
                    ref={fileInputRef}
                    id="tip-flyer-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageChange}
                    className="block w-full text-xs text-[#475569] file:mr-3 file:py-2 file:px-3.5 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#EFF6FF] file:text-[#0A4DA2] hover:file:bg-[#DBEAFE] cursor-pointer"
                  />
                  {imagePreview && (
                    <div className="mt-2 flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imagePreview}
                        alt="Uploaded scholarship flyer preview"
                        className="w-12 h-12 rounded-lg object-cover border border-[#CBD5E1]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setImagePreview(null);
                          setImageBase64(null);
                          setMimeType(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="text-[11px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Remove image
                      </button>
                    </div>
                  )}
                </div>

              </div>

              <div>
                <label
                  htmlFor="tip-raw-text"
                  className="block text-xs font-semibold text-[#0F172A] mb-1"
                >
                  Paste Announcement Caption or Details
                </label>
                <textarea
                  id="tip-raw-text"
                  rows={3}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Paste the post caption, requirements, deadline, and application link..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2] [field-sizing:content] min-h-[72px]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#475569]">
                  Reads details from your poster or caption to fill in the fields below.
                </span>
                <button
                  type="button"
                  disabled={extracting}
                  onClick={handleAutoFill}
                  className="min-h-[38px] px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>{extracting ? "Extracting..." : "Auto-Fill Details"}</span>
                  <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
                </button>
              </div>
            </div>

            {/* Step 2: Review & Verify Fields */}
            <div ref={step2Ref} className="space-y-4 scroll-mt-20">
              <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                Step 2 · Review &amp; Confirm Scholarship Details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="tip-title" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Scholarship Title <span className="text-[#E8453C]">*</span>
                  </label>
                  <input
                    id="tip-title"
                    type="text"
                    required
                    aria-invalid={titleInvalid}
                    onBlur={() => setTouched((p) => ({ ...p, title: true }))}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Batangas City Iskolar ng Bayan"
                    className={`w-full min-h-[40px] px-3 py-2 text-xs rounded-xl border bg-white focus:outline-none ${
                      titleInvalid ? "border-[#E8453C]" : "border-[#CBD5E1] focus:border-[#0A4DA2]"
                    }`}
                  />
                </div>

                <div>
                  <label htmlFor="tip-provider" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Sponsor / Provider <span className="text-[#E8453C]">*</span>
                  </label>
                  <input
                    id="tip-provider"
                    type="text"
                    required
                    aria-invalid={providerInvalid}
                    onBlur={() => setTouched((p) => ({ ...p, provider: true }))}
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    placeholder="e.g., City Government of Batangas / CHED"
                    className={`w-full min-h-[40px] px-3 py-2 text-xs rounded-xl border bg-white focus:outline-none ${
                      providerInvalid ? "border-[#E8453C]" : "border-[#CBD5E1] focus:border-[#0A4DA2]"
                    }`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tip-app-link" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Direct Application Link <span className="text-[#64748B] font-normal">(Optional — leave blank for walk-in / office filing)</span>
                </label>
                <input
                  id="tip-app-link"
                  type="url"
                  aria-invalid={linkInvalid}
                  onBlur={() => setTouched((p) => ({ ...p, applicationLink: true }))}
                  value={applicationLink}
                  onChange={(e) => setApplicationLink(e.target.value)}
                  placeholder="https://forms.gle/... (optional if submitted in person)"
                  className={`w-full min-h-[40px] px-3 py-2 text-xs rounded-xl border bg-white focus:outline-none ${
                    linkInvalid ? "border-[#E8453C]" : "border-[#CBD5E1] focus:border-[#0A4DA2]"
                  }`}
                />
                {isSocialUrl && (
                  <p className="text-[11px] text-[#B91C1C] font-medium mt-1">
                    Please paste the direct application form or portal URL instead of a social media post link.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="tip-description" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Program Summary
                </label>
                <textarea
                  id="tip-description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief overview of the scholarship, eligible campuses, and slots..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2] [field-sizing:content] min-h-[60px]"
                />
              </div>

              {/* Dedicated Required Documents List */}
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="tip-new-doc"
                    className="block text-xs font-semibold text-[#0F172A]"
                  >
                    Required Documents Checklist
                  </label>
                  <span className="text-[11px] text-[#64748B] tabular-nums-strict">
                    {requiredDocs.length} {requiredDocs.length === 1 ? "item" : "items"}
                  </span>
                </div>

                {requiredDocs.length > 0 && (
                  <ul className="space-y-1.5">
                    {requiredDocs.map((doc, idx) => (
                      <li
                        key={`${doc}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs text-[#0F172A]"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <CheckIcon className="w-3.5 h-3.5 text-[#0A4DA2] shrink-0" />
                          <span className="truncate">{doc}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDoc(idx)}
                          aria-label={`Remove ${doc}`}
                          className="text-[#64748B] hover:text-[#B91C1C] font-bold px-1.5 cursor-pointer"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex items-center gap-2">
                  <input
                    id="tip-new-doc"
                    type="text"
                    value={newDocInput}
                    onChange={(e) => setNewDocInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddDoc();
                      }
                    }}
                    placeholder="Add a requirement (e.g., Certificate of Indigency, 2x2 ID)"
                    className="flex-1 min-h-[36px] px-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDoc}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] text-xs font-semibold text-[#0F172A] shrink-0 cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="tip-award" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Grant / Allowance
                  </label>
                  <input
                    id="tip-award"
                    type="text"
                    value={awardAmount}
                    onChange={(e) => setAwardAmount(e.target.value)}
                    placeholder="e.g., ₱15,000 / sem or Tuition"
                    className="w-full min-h-[38px] px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2]"
                  />
                </div>

                <div>
                  <label htmlFor="tip-deadline" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Deadline
                  </label>
                  <input
                    id="tip-deadline"
                    type="date"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2]"
                  />
                </div>

                <div>
                  <label htmlFor="tip-gwa" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Min GWA Cutoff
                  </label>
                  <input
                    id="tip-gwa"
                    type="number"
                    step="0.01"
                    value={minGwa}
                    onChange={(e) => setMinGwa(e.target.value)}
                    placeholder="e.g., 2.00 or 85"
                    className="w-full min-h-[38px] px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2] tabular-nums-strict"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="tip-income" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Income Ceiling
                  </label>
                  <select
                    id="tip-income"
                    value={maxIncomeBracket}
                    onChange={(e) => setMaxIncomeBracket(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2]"
                  >
                    <option value="">Open / Any</option>
                    <option value="LOW">Low Income</option>
                    <option value="MIDDLE">Middle Income</option>
                    <option value="HIGH">High Income</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="tip-city" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Target City / Province
                  </label>
                  <input
                    id="tip-city"
                    type="text"
                    value={targetCity}
                    onChange={(e) => setTargetCity(e.target.value)}
                    placeholder="e.g., Batangas City"
                    className="w-full min-h-[38px] px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2]"
                  />
                </div>

                <div>
                  <label htmlFor="tip-uni" className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Target University
                  </label>
                  <input
                    id="tip-uni"
                    type="text"
                    value={targetUniversity}
                    onChange={(e) => setTargetUniversity(e.target.value)}
                    placeholder="e.g., BatStateU"
                    className="w-full min-h-[38px] px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[42px] px-5 py-2 rounded-full border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[42px] px-6 py-2 rounded-full bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{submitting ? "Submitting..." : "Submit Scholarship Tip (+50 Pts)"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
