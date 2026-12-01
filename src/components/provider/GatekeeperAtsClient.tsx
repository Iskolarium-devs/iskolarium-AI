"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { InteractiveDotMatrix } from "@/components/motion/InteractiveDotMatrix";
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  ShieldCheckIcon,
  UsersGroupIcon,
} from "@/components/OutlineIcons";

interface DocumentLinkEntry {
  label: string;
  url: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  source?: "UPLOAD" | "LINK";
}

interface QuestionAnswerEntry {
  question: string;
  answer: string;
}

interface AtsApplicationItem {
  id: string;
  scholarshipId: string;
  studentId: string;
  status: string;
  matchScoreSnapshot: number;
  passedHardGates: boolean;
  gateFailureReasons: string[];
  documentLinksJson: DocumentLinkEntry[] | unknown;
  answersJson: QuestionAnswerEntry[] | unknown;
  feedbackComment: string | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
  student: {
    id: string;
    name: string;
    email: string;
    studentProfile: {
      gwa: number | null;
      university: string | null;
      program: string | null;
      city: string | null;
      incomeBracket: string | null;
    } | null;
  };
}

interface AtsResponse {
  scholarship: {
    id: string;
    title: string;
    applicationMode: string;
    requiredDocuments: string[];
    customQuestions: string[];
    linkedGroupId: string | null;
    linkedGroup: {
      id: string;
      name: string;
      inviteCode: string;
    } | null;
  };
  applications: AtsApplicationItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalMatching: number;
    totalPages: number;
  };
  counts: {
    total: number;
    eligibleCount: number;
    flaggedCount: number;
    eligible90PlusCount: number;
    needsRevisionCount: number;
    acceptedCount: number;
    statusCounts: Record<string, number>;
  };
}

const STATUS_PILLS = [
  { id: "ALL", label: "All Statuses" },
  { id: "SUBMITTED", label: "Submitted" },
  { id: "UNDER_REVIEW", label: "Under Review" },
  { id: "NEEDS_REVISION", label: "Needs Revision" },
  { id: "SHORTLISTED", label: "Shortlisted" },
  { id: "ACCEPTED", label: "Accepted" },
  { id: "REJECTED", label: "Rejected" },
] as const;

const STATUS_BADGE_MAP: Record<string, { label: string; className: string }> = {
  SUBMITTED: {
    label: "Submitted",
    className: "bg-[#EFF6FF] border-[#BFDBFE] text-[#0A4DA2]",
  },
  UNDER_REVIEW: {
    label: "Under Review",
    className: "bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1]",
  },
  NEEDS_REVISION: {
    label: "Needs Revision",
    className: "bg-[#FEF3C7] border-[#FDE68A] text-[#D97706]",
  },
  SHORTLISTED: {
    label: "Shortlisted",
    className: "bg-[#FFF7ED] border-[#FED7AA] text-[#C2410C]",
  },
  ACCEPTED: {
    label: "Accepted",
    className: "bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]",
  },
  REJECTED: {
    label: "Rejected",
    className: "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]",
  },
};

function getMatchBadgeClass(score: number, passed: boolean): string {
  if (!passed) return "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]";
  if (score >= 90) return "bg-[#FEF3C7] border-[#FDE047] text-[#D97706]";
  if (score >= 70) return "bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]";
  return "bg-[#EFF6FF] border-[#BFDBFE] text-[#0A4DA2]";
}

function parseDocLinks(raw: unknown): DocumentLinkEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (x): x is DocumentLinkEntry =>
      Boolean(x) &&
      typeof x === "object" &&
      typeof (x as DocumentLinkEntry).label === "string" &&
      typeof (x as DocumentLinkEntry).url === "string"
  );
}

function parseAnswers(raw: unknown): QuestionAnswerEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (x): x is QuestionAnswerEntry =>
      Boolean(x) &&
      typeof x === "object" &&
      typeof (x as QuestionAnswerEntry).question === "string" &&
      typeof (x as QuestionAnswerEntry).answer === "string"
  );
}

export function GatekeeperAtsClient({ scholarshipId }: { scholarshipId: string }) {
  const [data, setData] = useState<AtsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [gate, setGate] = useState<"ELIGIBLE" | "FLAGGED">("ELIGIBLE");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);

  // Slide-over drawer state
  const drawerRef = useRef<HTMLDialogElement | null>(null);
  const drawerHeadingId = useId();
  const tableCaptionId = useId();
  const feedbackTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [selectedApp, setSelectedApp] = useState<AtsApplicationItem | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState("");
  const [notesDraft, setNotesDraft] = useState("");
  const [savingEval, setSavingEval] = useState(false);
  const [evalError, setEvalError] = useState("");
  const [evalSuccess, setEvalSuccess] = useState("");
  const [previewDocKey, setPreviewDocKey] = useState<string | null>(null);

  const fetchApplications = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        gate,
        status: statusFilter,
        page: String(page),
      });
      const res = await fetch(
        `/api/provider/scholarships/${scholarshipId}/applications?${params.toString()}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to load Review Applicants.");
      }
      setData(json as AtsResponse);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Review Applicants.");
    } finally {
      setLoading(false);
    }
  }, [scholarshipId, gate, statusFilter, page]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (selectedApp && !dialog.open) {
      dialog.showModal();
    } else if (!selectedApp && dialog.open) {
      dialog.close();
    }
  }, [selectedApp]);

  // Fallback light-dismiss for slide-over drawer
  useEffect(() => {
    const dialog = drawerRef.current;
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
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };
    dialog.addEventListener("pointerdown", handleDown);
    dialog.addEventListener("pointerup", handleUp);
    return () => {
      dialog.removeEventListener("pointerdown", handleDown);
      dialog.removeEventListener("pointerup", handleUp);
    };
  }, [selectedApp]);

  const openDrawer = (app: AtsApplicationItem) => {
    setSelectedApp(app);
    setFeedbackDraft(app.feedbackComment ?? "");
    setNotesDraft(app.internalNotes ?? "");
    setEvalError("");
    setEvalSuccess("");
  };

  const closeDrawer = () => {
    setSelectedApp(null);
    setEvalError("");
    setEvalSuccess("");
  };

  const handleEvaluate = async (targetStatus: string) => {
    if (!selectedApp) return;
    setEvalError("");
    setEvalSuccess("");

    if (targetStatus === "NEEDS_REVISION" && !feedbackDraft.trim()) {
      setEvalError(
        "Please write a Student Feedback Comment explaining what documents or links need revision."
      );
      feedbackTextareaRef.current?.focus();
      return;
    }

    setSavingEval(true);
    try {
      const res = await fetch(`/api/provider/applications/${selectedApp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: targetStatus,
          feedbackComment: feedbackDraft.trim() || null,
          internalNotes: notesDraft.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to save evaluation.");
      }

      const updated = json.application as AtsApplicationItem;
      setSelectedApp(updated);
      setEvalSuccess(
        targetStatus === "ACCEPTED" && json.enrolledGroupId
          ? "Applicant Accepted and automatically enrolled in your Official Scholar GC."
          : `Status updated to ${STATUS_BADGE_MAP[targetStatus]?.label || targetStatus}.`
      );
      await fetchApplications();
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setSavingEval(false);
    }
  };

  const counts = data?.counts;
  const applications = data?.applications ?? [];
  const pagination = data?.pagination;

  return (
    <div className="relative overflow-hidden flex-1 bg-[#F4F8FF]">
      <InteractiveDotMatrix />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Top Header */}
        <header className="surface-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <Link
              href="/provider/scholarships"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0A4DA2] hover:underline"
            >
              <ChevronLeftIcon className="w-3.5 h-3.5" />
              Back to My Scholarships
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]">
                <ShieldCheckIcon className="w-3 h-3 text-current" />
                Review Applicants
              </span>
              {data?.scholarship.linkedGroup && (
                <Link
                  href={`/groups/${data.scholarship.linkedGroup.id}`}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] hover:bg-[#BBF7D0]"
                >
                  <UsersGroupIcon className="w-3 h-3 text-current" />
                  Linked GC: {data.scholarship.linkedGroup.name}
                </Link>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight truncate">
              {data?.scholarship.title || "Applicant Evaluation Board"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={`/api/provider/scholarships/${scholarshipId}/applications/export`}
              className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Export Shortlist CSV</span>
              <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
            </a>
          </div>
        </header>

        {/* Top KPI Strip */}
        <section
          aria-label="Applicant pipeline KPIs"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div className="surface-card p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Total Applicants
            </span>
            <p className="text-3xl font-bold text-[#0F172A] mt-1.5 tabular-nums-strict">
              {(counts?.total ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-[#64748B] mt-1 tabular-nums-strict">
              {counts?.eligibleCount ?? 0} eligible · {counts?.flaggedCount ?? 0} flagged
            </p>
          </div>

          <div className="surface-card p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Eligible 90%+ Match
            </span>
            <p className="text-3xl font-bold text-[#D97706] mt-1.5 tabular-nums-strict">
              {(counts?.eligible90PlusCount ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Top-tier Hybrid Score</p>
          </div>

          <div className="surface-card p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Needs Revision
            </span>
            <p className="text-3xl font-bold text-[#D97706] mt-1.5 tabular-nums-strict">
              {(counts?.needsRevisionCount ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Awaiting student link fix</p>
          </div>

          <div className="surface-card p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Accepted Scholars
            </span>
            <p className="text-3xl font-bold text-[#15803D] mt-1.5 tabular-nums-strict">
              {(counts?.acceptedCount ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Auto-enrolled if GC linked</p>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="surface-card p-4 border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs sm:text-sm font-semibold"
          >
            {error}
          </div>
        )}

        {/* Tabs & Status Filter Toolbar */}
        <section className="surface-card p-4 sm:p-5 space-y-4">
          <div
            role="tablist"
            aria-label="Applicant Eligibility Filter"
            className="flex items-center gap-6 border-b border-[#E2E8F0]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={gate === "ELIGIBLE"}
              onClick={() => {
                setGate("ELIGIBLE");
                setPage(1);
              }}
              className={`relative pb-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer tabular-nums-strict border-b-2 ${
                gate === "ELIGIBLE"
                  ? "border-[#0A4DA2] text-[#0A4DA2]"
                  : "border-transparent text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              Eligible Candidates ({counts?.eligibleCount ?? 0})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={gate === "FLAGGED"}
              onClick={() => {
                setGate("FLAGGED");
                setPage(1);
              }}
              className={`relative pb-3 text-xs sm:text-sm font-bold transition-colors cursor-pointer tabular-nums-strict border-b-2 ${
                gate === "FLAGGED"
                  ? "border-[#E8453C] text-[#B91C1C]"
                  : "border-transparent text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              Flagged / Ineligible ({counts?.flaggedCount ?? 0})
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {STATUS_PILLS.map((pill) => {
              const active = statusFilter === pill.id;
              const pillCount =
                pill.id === "ALL"
                  ? gate === "ELIGIBLE"
                    ? counts?.eligibleCount ?? 0
                    : counts?.flaggedCount ?? 0
                  : counts?.statusCounts?.[pill.id] ?? 0;

              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(pill.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer tabular-nums-strict ${
                    active
                      ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                      : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]"
                  }`}
                >
                  {pill.label} ({pillCount})
                </button>
              );
            })}
          </div>
        </section>

        {/* Responsive Candidates Table */}
        <section className="surface-card overflow-hidden">
          {loading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-16 bg-[#F1F5F9] rounded-xl animate-pulse" />
              ))}
            </div>
          ) : applications.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="text-sm font-bold text-[#0F172A]">
                No applicants in this view yet
              </p>
              <p className="text-xs text-[#64748B]">
                Students applying directly via the feed will be ranked here by Hybrid Match Score.
              </p>
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby={tableCaptionId}
              className="overflow-x-auto max-h-[65vh]"
            >
              <table className="w-full text-left border-separate border-spacing-0">
                <caption id={tableCaptionId} className="sr-only">
                  Ranked scholarship applicant evaluations
                </caption>
                <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
                  <tr>
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#475569] border-b border-[#E2E8F0]"
                    >
                      Applicant
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#475569] border-b border-[#E2E8F0]"
                    >
                      Academic Fit
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#475569] border-b border-[#E2E8F0]"
                    >
                      Match Score
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#475569] border-b border-[#E2E8F0]"
                    >
                      Gatekeeper Notes
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#475569] border-b border-[#E2E8F0]"
                    >
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#475569] border-b border-[#E2E8F0] text-right"
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {applications.map((app) => {
                    const prof = app.student.studentProfile;
                    const badgeMeta = STATUS_BADGE_MAP[app.status] ?? {
                      label: app.status,
                      className: "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]",
                    };

                    return (
                      <tr key={app.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <th
                          scope="row"
                          className="px-5 py-4 align-top font-normal whitespace-nowrap"
                        >
                          <p className="text-sm font-bold text-[#0F172A]">
                            {app.student.name}
                          </p>
                          <p className="text-xs text-[#64748B]">{app.student.email}</p>
                        </th>

                        <td className="px-4 py-4 align-top text-xs text-[#334155]">
                          <p className="font-semibold text-[#0F172A]">
                            {prof?.university || "School not set"}
                          </p>
                          <p className="text-[#64748B] tabular-nums-strict">
                            GWA: <strong>{prof?.gwa != null ? prof.gwa.toFixed(2) : "—"}</strong>{" "}
                            · {prof?.program || "Major —"} · {prof?.city || "City —"} ·{" "}
                            {prof?.incomeBracket || "Income —"}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold border tabular-nums-strict ${getMatchBadgeClass(
                              app.matchScoreSnapshot,
                              app.passedHardGates
                            )}`}
                          >
                            {app.matchScoreSnapshot}%
                          </span>
                        </td>

                        <td className="px-4 py-4 align-top text-xs max-w-xs">
                          {app.passedHardGates ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D]">
                              <CheckIcon className="w-3 h-3 text-current" />
                              Passed All Gates
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {app.gateFailureReasons.map((reason, idx) => (
                                <span
                                  key={idx}
                                  className="inline-block px-2 py-0.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-semibold text-[#B91C1C]"
                                >
                                  {reason}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeMeta.className}`}
                          >
                            {badgeMeta.label}
                          </span>
                        </td>

                        <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openDrawer(app)}
                            className="px-4 py-1.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            Evaluate
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {pagination && pagination.totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between text-xs text-[#475569] tabular-nums-strict">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.totalMatching}{" "}
                applicants)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-full border border-[#CBD5E1] bg-white disabled:opacity-40 font-semibold cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1 rounded-full border border-[#CBD5E1] bg-white disabled:opacity-40 font-semibold cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Native <dialog> Slide-Over Evaluator Drawer */}
      <dialog
        ref={drawerRef}
        aria-labelledby={drawerHeadingId}
        data-lenis-prevent
        onClose={closeDrawer}
        {...({ closedby: "any" } as Record<string, string>)}
        className="ml-auto my-0 mr-0 h-dvh max-h-dvh w-[min(100vw,36rem)] border-l border-[#E2E8F0] bg-white p-0 text-[#0F172A] shadow-2xl overflow-y-auto"
      >
        {selectedApp && (
          <div className="p-6 sm:p-7 space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border tabular-nums-strict ${getMatchBadgeClass(
                      selectedApp.matchScoreSnapshot,
                      selectedApp.passedHardGates
                    )}`}
                  >
                    {selectedApp.matchScoreSnapshot}% Match
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      STATUS_BADGE_MAP[selectedApp.status]?.className ||
                      "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]"
                    }`}
                  >
                    {STATUS_BADGE_MAP[selectedApp.status]?.label || selectedApp.status}
                  </span>
                </div>
                <h1 id={drawerHeadingId} className="text-xl font-bold text-[#0F172A] truncate">
                  {selectedApp.student.name}
                </h1>
                <p className="text-xs text-[#64748B]">{selectedApp.student.email}</p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close evaluator drawer"
                className="w-9 h-9 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center text-lg font-bold shrink-0 cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Combined PDF Packet Action */}
            <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0A4DA2]">
                  Printable Committee Dossier
                </p>
                <p className="text-[11px] text-[#475569]">
                  Merges profile, Q&amp;A, and uploaded PDFs/images into one PDF.
                </p>
              </div>
              <a
                href={`/api/provider/applications/${selectedApp.id}/packet`}
                className="px-3.5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <span>Download PDF Packet</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
              </a>
            </div>

            {/* Gatekeeper Summary */}
            {!selectedApp.passedHardGates && (
              <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#B91C1C]">
                  Hard Gatekeeper Flags
                </p>
                <ul className="list-disc pl-4 text-xs text-[#B91C1C] space-y-0.5">
                  {selectedApp.gateFailureReasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Academic Snapshot */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="block text-[10px] font-bold uppercase text-[#64748B]">
                  GWA
                </span>
                <span className="font-bold text-[#0F172A] tabular-nums-strict">
                  {selectedApp.student.studentProfile?.gwa != null
                    ? selectedApp.student.studentProfile.gwa.toFixed(2)
                    : "Not set"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="block text-[10px] font-bold uppercase text-[#64748B]">
                  Income Tier
                </span>
                <span className="font-bold text-[#0F172A] uppercase">
                  {selectedApp.student.studentProfile?.incomeBracket || "Not set"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="block text-[10px] font-bold uppercase text-[#64748B]">
                  University
                </span>
                <span className="font-bold text-[#0F172A] block truncate">
                  {selectedApp.student.studentProfile?.university || "Not set"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="block text-[10px] font-bold uppercase text-[#64748B]">
                  Major / Residency
                </span>
                <span className="font-bold text-[#0F172A] block truncate">
                  {selectedApp.student.studentProfile?.program || "—"} ·{" "}
                  {selectedApp.student.studentProfile?.city || "—"}
                </span>
              </div>
            </div>

            {/* Submitted Documents + Inline Preview */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Submitted Documents
              </h2>
              {parseDocLinks(selectedApp.documentLinksJson).length === 0 ? (
                <p className="text-xs text-[#64748B]">No documents attached.</p>
              ) : (
                <div className="space-y-2.5">
                  {parseDocLinks(selectedApp.documentLinksJson).map((doc, idx) => {
                    const isInternal = doc.url.startsWith("/api/files/applications/");
                    const lowerUrl = doc.url.toLowerCase();
                    const isPdf =
                      doc.mimeType === "application/pdf" || lowerUrl.endsWith(".pdf");
                    const isImage =
                      Boolean(doc.mimeType && doc.mimeType.startsWith("image/")) ||
                      /\.(jpg|jpeg|png|webp)(\?|$)/i.test(lowerUrl);
                    const canPreview = isInternal && (isPdf || isImage);
                    const itemKey = `${selectedApp.id}-${idx}`;
                    const isOpenPreview = previewDocKey === itemKey;

                    return (
                      <div
                        key={itemKey}
                        className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F172A] truncate">
                              {doc.label}
                            </p>
                            <p className="text-[11px] text-[#64748B] truncate">
                              {doc.fileName || doc.url}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {canPreview && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewDocKey(isOpenPreview ? null : itemKey)
                                }
                                className="px-2.5 py-1 rounded-full border border-[#0A4DA2] bg-white text-[11px] font-bold text-[#0A4DA2] hover:bg-[#EFF6FF] cursor-pointer"
                              >
                                {isOpenPreview ? "Hide" : "Preview"}
                              </button>
                            )}
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#CBD5E1] text-[11px] font-semibold text-[#0F172A] hover:border-[#0A4DA2] hover:text-[#0A4DA2]"
                            >
                              <span>Open</span>
                              <ArrowUpRightIcon className="w-3 h-3" />
                            </a>
                          </div>
                        </div>

                        {isOpenPreview && canPreview && (
                          <div className="rounded-xl border border-[#CBD5E1] bg-white overflow-hidden">
                            {isPdf ? (
                              <iframe
                                src={doc.url}
                                title={doc.label}
                                className="w-full h-80 border-0"
                              />
                            ) : (
                              <div className="p-2 flex justify-center bg-[#0F172A]/5">
                                <img
                                  src={doc.url}
                                  alt={doc.label}
                                  className="max-h-80 w-auto rounded object-contain"
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Screening Answers */}
            {parseAnswers(selectedApp.answersJson).length > 0 && (
              <section className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                  Screening Responses
                </h2>
                <div className="space-y-2.5">
                  {parseAnswers(selectedApp.answersJson).map((ans, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1"
                    >
                      <p className="text-xs font-bold text-[#0F172A]">{ans.question}</p>
                      <p className="text-xs text-[#475569] leading-relaxed whitespace-pre-line">
                        {ans.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Evaluation Comments & Private Notes */}
            <section className="space-y-4 pt-2 border-t border-[#E2E8F0]">
              <div>
                <label
                  htmlFor="eval-feedback-comment"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  Student Feedback Comment{" "}
                  <span className="text-[#D97706] font-semibold">
                    (Visible to student · required for Needs Revision)
                  </span>
                </label>
                <textarea
                  ref={feedbackTextareaRef}
                  id="eval-feedback-comment"
                  rows={3}
                  value={feedbackDraft}
                  onChange={(e) => setFeedbackDraft(e.target.value)}
                  placeholder="e.g. Please update Google Drive access on your Certificate of Indigency to 'Anyone with the link can view'..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-xs sm:text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>

              <div>
                <label
                  htmlFor="eval-internal-notes"
                  className="block text-xs font-bold text-[#0F172A] mb-1"
                >
                  Private Committee Notes{" "}
                  <span className="text-[#64748B] font-normal">
                    (Hidden from student · included in CSV export)
                  </span>
                </label>
                <textarea
                  id="eval-internal-notes"
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Internal committee evaluation notes..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs sm:text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>

              {evalError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]"
                >
                  {evalError}
                </div>
              )}

              {evalSuccess && (
                <div className="p-3 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-xs font-semibold text-[#15803D]">
                  {evalSuccess}
                </div>
              )}

              {/* 1-Click Status Actions */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  1-Click Evaluation Decision
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={savingEval}
                    onClick={() => handleEvaluate("UNDER_REVIEW")}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-[#7DD3FC] bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Under Review
                  </button>
                  <button
                    type="button"
                    disabled={savingEval}
                    onClick={() => handleEvaluate("NEEDS_REVISION")}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#D97706] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Request Revision
                  </button>
                  <button
                    type="button"
                    disabled={savingEval}
                    onClick={() => handleEvaluate("SHORTLISTED")}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#C2410C] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Shortlist
                  </button>
                  <button
                    type="button"
                    disabled={savingEval}
                    onClick={() => handleEvaluate("ACCEPTED")}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-50 col-span-1 sm:col-span-2"
                  >
                    Accept{data?.scholarship.linkedGroup ? " + Enroll Official GC" : ""}
                  </button>
                  <button
                    type="button"
                    disabled={savingEval}
                    onClick={() => handleEvaluate("REJECTED")}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </dialog>
    </div>
  );
}
