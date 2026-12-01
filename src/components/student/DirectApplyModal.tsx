"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  formatFileSize,
  uploadApplicationDocument,
  type UploadedDocMeta,
} from "@/lib/client-upload";
import {
  CheckIcon,
  ShieldCheckIcon,
  GraduationCapIcon,
  ArrowUpRightIcon,
} from "@/components/OutlineIcons";

export interface DirectApplyScholarship {
  id: string;
  title: string;
  provider: string;
  awardAmount: string | null;
  deadlineDate: string | null;
  requiredDocuments?: string[] | unknown;
  customQuestions?: string[] | unknown;
  matchScore?: number;
}

export interface DirectApplyStudentSummary {
  name?: string;
  email?: string;
  gwa?: number | null;
  university?: string | null;
  program?: string | null;
  city?: string | null;
  incomeBracket?: string | null;
}

interface DirectApplyModalProps {
  open: boolean;
  scholarship: DirectApplyScholarship;
  studentSummary?: DirectApplyStudentSummary | null;
  onClose: () => void;
  onSubmitted: (scholarshipId: string, application: { id: string; status: string }) => void;
}

function normalizeStringList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function isValidHttps(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isInternalFileUrl(raw: string): boolean {
  return /^\/api\/files\/applications\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(
    raw.trim()
  );
}

export function DirectApplyModal({
  open,
  scholarship,
  studentSummary,
  onClose,
  onSubmitted,
}: DirectApplyModalProps) {
  const headingId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const requiredDocs = normalizeStringList(scholarship.requiredDocuments);
  const customQuestions = normalizeStringList(scholarship.customQuestions);

  const [docValues, setDocValues] = useState<Record<string, string>>({});
  const [uploadedMeta, setUploadedMeta] = useState<Record<string, UploadedDocMeta>>({});
  const [uploadingDoc, setUploadingDoc] = useState<Record<string, boolean>>({});
  const [docUploadErrors, setDocUploadErrors] = useState<Record<string, string>>({});
  const [linkModeDocs, setLinkModeDocs] = useState<Record<string, boolean>>({});
  const [answerValues, setAnswerValues] = useState<Record<string, string>>({});
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedApp, setSubmittedApp] = useState<{ id: string; status: string } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setDocValues({});
      setUploadedMeta({});
      setUploadingDoc({});
      setDocUploadErrors({});
      setLinkModeDocs({});
      setAnswerValues({});
      setTouchedFields({});
      setSubmitError(null);
      setSubmittedApp(null);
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

  const handleFileChange = async (docLabel: string, file: File | null) => {
    if (!file) return;
    setDocUploadErrors((prev) => ({ ...prev, [docLabel]: "" }));
    setSubmitError(null);
    setUploadingDoc((prev) => ({ ...prev, [docLabel]: true }));
    try {
      const meta = await uploadApplicationDocument(file);
      setUploadedMeta((prev) => ({ ...prev, [docLabel]: meta }));
      setDocValues((prev) => ({ ...prev, [docLabel]: meta.url }));
      setTouchedFields((prev) => ({ ...prev, [`doc:${docLabel}`]: true }));
    } catch (err) {
      setDocUploadErrors((prev) => ({
        ...prev,
        [docLabel]:
          err instanceof Error ? err.message : "Failed to upload document.",
      }));
    } finally {
      setUploadingDoc((prev) => ({ ...prev, [docLabel]: false }));
    }
  };

  const clearUploadedDoc = (docLabel: string) => {
    setUploadedMeta((prev) => {
      const copy = { ...prev };
      delete copy[docLabel];
      return copy;
    });
    setDocValues((prev) => ({ ...prev, [docLabel]: "" }));
    setDocUploadErrors((prev) => ({ ...prev, [docLabel]: "" }));
  };

  const validateDocError = (label: string, val: string): string | null => {
    if (docUploadErrors[label]) return docUploadErrors[label];
    const trimmed = val.trim();
    if (!trimmed) return `Upload a PDF/image or enter an https:// link for ${label}.`;
    if (!isInternalFileUrl(trimmed) && !isValidHttps(trimmed)) {
      return "Upload a PDF/JPG/PNG/WebP file or paste a valid https:// link.";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);

    const allTouched: Record<string, boolean> = {};
    requiredDocs.forEach((doc) => {
      allTouched[`doc:${doc}`] = true;
    });
    customQuestions.forEach((q) => {
      allTouched[`q:${q}`] = true;
    });
    setTouchedFields((prev) => ({ ...prev, ...allTouched }));

    // Check validity and focus first invalid input on failed submit
    for (let i = 0; i < requiredDocs.length; i++) {
      const doc = requiredDocs[i];
      if (validateDocError(doc, docValues[doc] || "")) {
        const el = formRef.current?.querySelector<HTMLInputElement>(
          `[data-doc-index="${i}"]`
        );
        el?.focus();
        setSubmitError("Please upload all required documents or fix highlighted entries before submitting.");
        return;
      }
    }

    for (let i = 0; i < customQuestions.length; i++) {
      const q = customQuestions[i];
      if (!(answerValues[q] || "").trim()) {
        const el = formRef.current?.querySelector<HTMLTextAreaElement>(
          `[data-question-index="${i}"]`
        );
        el?.focus();
        setSubmitError("Please answer all screening questions before submitting.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const documentLinks = requiredDocs.map((label) => {
        const url = (docValues[label] || "").trim();
        const meta = uploadedMeta[label];
        if (meta && meta.url === url) {
          return {
            label,
            url: meta.url,
            storageKey: meta.storageKey,
            fileName: meta.fileName,
            mimeType: meta.mimeType,
            sizeBytes: meta.sizeBytes,
            source: "UPLOAD" as const,
          };
        }
        return { label, url, source: "LINK" as const };
      });
      const answers = customQuestions.map((question) => ({
        question,
        answer: (answerValues[question] || "").trim(),
      }));

      const res = await fetch(`/api/scholarships/${scholarship.id}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentLinks, answers }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Unable to submit application.");
        return;
      }

      const appSummary = {
        id: data.application.id as string,
        status: data.application.status as string,
      };
      setSubmittedApp(appSummary);
      onSubmitted(scholarship.id, appSummary);
    } catch {
      setSubmitError("Network error while submitting application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const missingProfileFields =
    studentSummary &&
    (!studentSummary.university ||
      !studentSummary.program ||
      studentSummary.gwa == null ||
      !studentSummary.city ||
      !studentSummary.incomeBracket);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      data-lenis-prevent
      onClose={onClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="fixed inset-0 m-auto p-0 rounded-2xl border border-[#E2E8F0] bg-white max-w-2xl w-[calc(100%-2rem)] max-h-[88vh] overflow-y-auto z-50 text-[#0F172A] shadow-xl"
    >
      <div className="p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-[10px] font-bold uppercase tracking-wider">
                <ShieldCheckIcon className="w-3 h-3 text-current" />
                Direct In-App Application
              </span>
              <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                {scholarship.provider}
              </span>
            </div>
            <h1 id={headingId} className="text-xl sm:text-2xl font-bold text-[#0F172A]">
              {scholarship.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application modal"
            className="w-9 h-9 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center text-lg font-bold shrink-0 cursor-pointer"
          >
            ×
          </button>
        </div>

        {submittedApp ? (
          <div className="p-6 rounded-2xl bg-[#DCFCE7] border border-[#86EFAC] space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
                <CheckIcon className="w-5 h-5 text-white" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#166534]">
                  Application Submitted Directly
                </h2>
                <p className="text-xs sm:text-sm text-[#166534] leading-relaxed">
                  Your structured profile, uploaded documents, and screening responses have been sent to {" "}
                  <strong>{scholarship.provider}</strong> for Gatekeeper ATS review.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-full bg-white border border-[#86EFAC] text-[#15803D] hover:bg-[#F0FDF4] cursor-pointer"
              >
                Back to Feed
              </button>
              <Link
                href="/trackers"
                className="min-h-[40px] px-5 py-2 text-xs font-semibold rounded-full bg-[#15803D] hover:bg-[#166534] text-white inline-flex items-center gap-1.5"
              >
                <span>Track Live Status</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
              </Link>
            </div>
          </div>
        ) : (
          <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
            {/* Auto-Filled Academic Profile Summary */}
            <section
              aria-label="Auto-filled Academic Profile Summary"
              className="p-4 sm:p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <GraduationCapIcon className="w-4 h-4 text-[#0A4DA2]" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                    Auto-Filled Academic Profile
                  </h2>
                </div>
                <Link
                  href="/profile"
                  className="text-xs font-semibold text-[#0A4DA2] hover:underline"
                >
                  Edit Profile
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 bg-white rounded-lg border border-[#E2E8F0]">
                  <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                    Applicant
                  </span>
                  <span className="font-bold text-[#0F172A] block truncate">
                    {studentSummary?.name || "Student Account"}
                  </span>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-[#E2E8F0]">
                  <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                    GWA
                  </span>
                  <span className="font-bold text-[#0F172A] tabular-nums-strict block">
                    {studentSummary?.gwa != null ? studentSummary.gwa.toFixed(2) : "Not set"}
                  </span>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-[#E2E8F0]">
                  <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                    Income Tier
                  </span>
                  <span className="font-bold text-[#0F172A] uppercase block truncate">
                    {studentSummary?.incomeBracket || "Not set"}
                  </span>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-[#E2E8F0] col-span-2 sm:col-span-1">
                  <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                    School
                  </span>
                  <span className="font-bold text-[#0F172A] block truncate">
                    {studentSummary?.university || "Not set"}
                  </span>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-[#E2E8F0]">
                  <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                    Major / Program
                  </span>
                  <span className="font-bold text-[#0F172A] block truncate">
                    {studentSummary?.program || "Not set"}
                  </span>
                </div>
                <div className="p-2.5 bg-white rounded-lg border border-[#E2E8F0]">
                  <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                    Residency
                  </span>
                  <span className="font-bold text-[#0F172A] block truncate">
                    {studentSummary?.city || "Not set"}
                  </span>
                </div>
              </div>

              {missingProfileFields && (
                <p className="text-[11px] text-[#D97706] bg-[#FEF3C7] border border-[#FDE68A] rounded-lg px-3 py-2 font-medium">
                  Some academic profile fields are incomplete. Complete your profile before submitting so Gatekeeper checks evaluate your eligibility accurately.
                </p>
              )}
            </section>

            {/* Required Documents Upload / Link Section */}
            <section className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#0A4DA2] leading-relaxed">
                <strong className="font-bold block mb-0.5">
                  Direct Document Upload (PDF, JPG, PNG, WebP · Max 5 MB each)
                </strong>
                Upload clear scans or photos of each requirement directly. WebP images are automatically prepared in JPEG format for committee PDF packets.
              </div>

              {requiredDocs.length === 0 ? (
                <p className="text-xs text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
                  No document uploads are required for this grant. Confirm your academic summary above and answer any screening questions below.
                </p>
              ) : (
                <div className="space-y-4">
                  {requiredDocs.map((docLabel, index) => {
                    const fieldKey = `doc:${docLabel}`;
                    const inputId = `apply-doc-${scholarship.id}-${index}`;
                    const errorId = `apply-doc-err-${scholarship.id}-${index}`;
                    const hintId = `apply-doc-hint-${scholarship.id}-${index}`;
                    const value = docValues[docLabel] || "";
                    const meta = uploadedMeta[docLabel];
                    const isUploading = Boolean(uploadingDoc[docLabel]);
                    const useLinkFallback = Boolean(linkModeDocs[docLabel]);
                    const touched = Boolean(touchedFields[fieldKey]);
                    const errMsg = touched ? validateDocError(docLabel, value) : null;

                    return (
                      <div key={docLabel} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={inputId}
                            className="block text-xs font-bold text-[#0F172A]"
                          >
                            {docLabel}{" "}
                            <span className="text-[#E8453C]" aria-hidden="true">
                              *
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              clearUploadedDoc(docLabel);
                              setLinkModeDocs((prev) => ({
                                ...prev,
                                [docLabel]: !prev[docLabel],
                              }));
                            }}
                            className="text-[11px] font-semibold text-[#0A4DA2] hover:underline cursor-pointer"
                          >
                            {useLinkFallback ? "Upload file instead" : "Use https:// link"}
                          </button>
                        </div>

                        {useLinkFallback ? (
                          <>
                            <p id={hintId} className="text-[11px] text-[#64748B]">
                              Paste an https:// Google Drive or OneDrive view link.
                            </p>
                            <input
                              id={inputId}
                              name={fieldKey}
                              data-doc-index={index}
                              type="url"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              placeholder="https://drive.google.com/file/d/..."
                              value={value ?? ""}
                              aria-invalid={errMsg ? "true" : "false"}
                              aria-describedby={errMsg ? `${hintId} ${errorId}` : hintId}
                              onChange={(e) => {
                                const nextVal = e.target.value;
                                setDocValues((prev) => ({ ...prev, [docLabel]: nextVal }));
                                if (submitError) setSubmitError(null);
                              }}
                              onBlur={() =>
                                setTouchedFields((prev) => ({ ...prev, [fieldKey]: true }))
                              }
                              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#0A4DA2] ${
                                errMsg
                                  ? "border-[#E8453C] bg-[#FEF2F2]"
                                  : "border-[#CBD5E1] bg-white"
                              }`}
                            />
                          </>
                        ) : (
                          <>
                            <p id={hintId} className="text-[11px] text-[#64748B]">
                              Accepted formats: PDF, JPG, PNG, WebP (up to 5 MB).
                            </p>
                            {meta && isInternalFileUrl(value) ? (
                              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#86EFAC] bg-[#F0FDF4]">
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#166534] truncate">
                                    {meta.fileName}
                                  </p>
                                  <p className="text-[11px] text-[#15803D]">
                                    {meta.mimeType}
                                    {meta.sizeBytes ? ` · ${formatFileSize(meta.sizeBytes)}` : ""}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => clearUploadedDoc(docLabel)}
                                  className="px-3 py-1.5 rounded-full bg-white border border-[#86EFAC] text-[11px] font-semibold text-[#166534] hover:bg-[#DCFCE7] cursor-pointer shrink-0"
                                >
                                  Replace
                                </button>
                              </div>
                            ) : (
                              <input
                                id={inputId}
                                name={fieldKey}
                                data-doc-index={index}
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                                disabled={isUploading}
                                aria-invalid={errMsg ? "true" : "false"}
                                aria-describedby={errMsg ? `${hintId} ${errorId}` : hintId}
                                onChange={(e) => {
                                  const selected = e.target.files?.[0] || null;
                                  void handleFileChange(docLabel, selected);
                                  e.currentTarget.value = "";
                                }}
                                className={`block w-full text-xs text-[#475569] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border file:border-[#CBD5E1] file:text-xs file:font-semibold file:bg-[#F8FAFC] file:text-[#0F172A] hover:file:border-[#0A4DA2] hover:file:text-[#0A4DA2] file:cursor-pointer rounded-xl border p-2 ${
                                  errMsg
                                    ? "border-[#E8453C] bg-[#FEF2F2]"
                                    : "border-[#CBD5E1] bg-white"
                                }`}
                              />
                            )}
                            {isUploading && (
                              <p className="text-[11px] font-semibold text-[#0A4DA2]">
                                Uploading {docLabel}...
                              </p>
                            )}
                          </>
                        )}

                        {errMsg && (
                          <p id={errorId} className="text-xs font-semibold text-[#B91C1C]">
                            {errMsg}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Custom Screening Questions */}
            {customQuestions.length > 0 && (
              <section className="space-y-4 pt-2 border-t border-[#E2E8F0]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                  Screening Questions
                </h2>
                {customQuestions.map((question, index) => {
                  const fieldKey = `q:${question}`;
                  const inputId = `apply-q-${scholarship.id}-${index}`;
                  const errorId = `apply-q-err-${scholarship.id}-${index}`;
                  const value = answerValues[question] || "";
                  const touched = Boolean(touchedFields[fieldKey]);
                  const errMsg =
                    touched && !value.trim() ? "Please provide an answer." : null;

                  return (
                    <div key={question} className="space-y-1.5">
                      <label
                        htmlFor={inputId}
                        className="block text-xs font-bold text-[#0F172A]"
                      >
                        {question} <span className="text-[#E8453C]" aria-hidden="true">*</span>
                      </label>
                      <textarea
                        id={inputId}
                        name={fieldKey}
                        data-question-index={index}
                        rows={3}
                        required
                        maxLength={1000}
                        placeholder="Write a concise, clear answer..."
                        value={value ?? ""}
                        aria-invalid={errMsg ? "true" : "false"}
                        aria-describedby={errMsg ? errorId : undefined}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setAnswerValues((prev) => ({ ...prev, [question]: nextVal }));
                          if (submitError) setSubmitError(null);
                        }}
                        onBlur={() =>
                          setTouchedFields((prev) => ({ ...prev, [fieldKey]: true }))
                        }
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#0A4DA2] ${
                          errMsg
                            ? "border-[#E8453C] bg-[#FEF2F2]"
                            : "border-[#CBD5E1] bg-white"
                        }`}
                      />
                      {errMsg && (
                        <p id={errorId} className="text-xs font-semibold text-[#B91C1C]">
                          {errMsg}
                        </p>
                      )}
                    </div>
                  );
                })}
              </section>
            )}

            {submitError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]"
              >
                {submitError}
              </div>
            )}

            {/* Footer */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-4 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 py-2.5 text-xs font-semibold rounded-full border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || Object.values(uploadingDoc).some(Boolean)}
                className="min-h-[44px] px-6 py-2.5 text-xs sm:text-sm font-bold rounded-full bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white transition-colors cursor-pointer"
              >
                {Object.values(uploadingDoc).some(Boolean)
                  ? "Uploading Files..."
                  : submitting
                    ? "Submitting Application..."
                    : "Submit Direct Application"}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
