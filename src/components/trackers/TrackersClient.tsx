"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isValidDocumentUrl } from "@/lib/gatekeeper";
import {
  formatFileSize,
  uploadApplicationDocument,
  type UploadedDocMeta,
} from "@/lib/client-upload";
import {
  ChalkboardIcon,
  ExamIcon,
  CheckIcon,
  ArrowUpRightIcon,
  BackpackIcon,
  UsersGroupIcon,
  ShieldCheckIcon,
} from "@/components/OutlineIcons";

interface ChecklistItem {
  id: string;
  title: string;
  isCompleted: boolean;
}

interface LinkedGroupSummary {
  id: string;
  name: string;
  inviteCode?: string;
}

interface Scholarship {
  id: string;
  title: string;
  provider: string;
  deadlineDate: string | null;
  awardAmount: string | null;
  applicationLink: string;
  applicationMode?: string;
  requiredDocuments?: string[] | unknown;
  customQuestions?: string[] | unknown;
  linkedGroupId?: string | null;
  linkedGroup?: LinkedGroupSummary | null;
}

interface DocumentLinkEntry {
  label: string;
  url: string;
}

interface QuestionAnswerEntry {
  question: string;
  answer: string;
}

interface DirectApplicationRecord {
  id: string;
  scholarshipId: string;
  status: string;
  matchScoreSnapshot: number;
  passedHardGates: boolean;
  gateFailureReasons: string[] | unknown;
  documentLinksJson: DocumentLinkEntry[] | unknown;
  answersJson: QuestionAnswerEntry[] | unknown;
  feedbackComment: string | null;
  updatedAt: string;
}

interface Tracker {
  id: string;
  scholarshipId: string;
  status: string;
  progressPercentage: number;
  scholarship: Scholarship;
  checklistItems: ChecklistItem[];
  application?: DirectApplicationRecord | null;
}

const APPLICATION_STATUS_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  SUBMITTED: {
    label: "Submitted",
    badgeClass: "bg-[#EFF6FF] border-[#BFDBFE] text-[#0A4DA2]",
  },
  UNDER_REVIEW: {
    label: "Under Review",
    badgeClass: "bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1]",
  },
  NEEDS_REVISION: {
    label: "Needs Revision",
    badgeClass: "bg-[#FEF3C7] border-[#FDE68A] text-[#D97706]",
  },
  SHORTLISTED: {
    label: "Shortlisted",
    badgeClass: "bg-[#FFF7ED] border-[#FED7AA] text-[#C2410C]",
  },
  ACCEPTED: {
    label: "Accepted",
    badgeClass: "bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]",
  },
  REJECTED: {
    label: "Rejected",
    badgeClass: "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]",
  },
};

function parseStringArray(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    : [];
}

function parseDocumentLinks(raw: unknown): DocumentLinkEntry[] {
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

function isValidHttpsUrl(raw: string): boolean {
  try {
    return new URL(raw.trim()).protocol === "https:";
  } catch {
    return false;
  }
}

function formatDeadlineInfo(deadlineDate: string | null) {
  if (!deadlineDate) {
    return {
      label: "No deadline listed",
      badgeClass: "bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]",
    };
  }
  const date = new Date(deadlineDate);
  if (Number.isNaN(date.getTime())) {
    return {
      label: "No deadline listed",
      badgeClass: "bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]",
    };
  }
  const formatted = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const now = new Date();
  const diffDays = Math.ceil(
    (new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() -
      new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
      (1000 * 60 * 60 * 24)
  );
  if (diffDays < 0) {
    return {
      label: `Closed · ${formatted}`,
      badgeClass: "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]",
    };
  }
  if (diffDays === 0) {
    return {
      label: `Due Today · ${formatted}`,
      badgeClass: "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]",
    };
  }
  if (diffDays <= 7) {
    return {
      label: `Deadline: ${formatted} (${diffDays}d left)`,
      badgeClass: "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]",
    };
  }
  if (diffDays <= 21) {
    return {
      label: `Deadline: ${formatted} (${diffDays}d left)`,
      badgeClass: "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]",
    };
  }
  return {
    label: `Deadline: ${formatted} (${diffDays}d left)`,
    badgeClass: "bg-[#EFF6FF] border-[#BFDBFE] text-[#0A4DA2]",
  };
}

export function TrackersClient() {
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [loading, setLoading] = useState(true);
  const [newItemTitle, setNewItemTitle] = useState<{ [trackerId: string]: string }>({});
  const [revisionDocs, setRevisionDocs] = useState<Record<string, Record<string, string>>>({});
  const [revisionUploadedMeta, setRevisionUploadedMeta] = useState<Record<string, Record<string, UploadedDocMeta>>>({});
  const [revisionUploading, setRevisionUploading] = useState<Record<string, boolean>>({});
  const [revisionAnswers, setRevisionAnswers] = useState<Record<string, Record<string, string>>>({});
  const [resubmittingId, setResubmittingId] = useState<string | null>(null);
  const [revisionError, setRevisionError] = useState<Record<string, string>>({});
  const [revisionSuccess, setRevisionSuccess] = useState<Record<string, string>>({});
  const router = useRouter();

  const fetchTrackers = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/trackers", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (data.trackers) {
        const list = data.trackers as Tracker[];
        setTrackers(list);

        // Seed revision inputs for any NEEDS_REVISION applications
        const nextDocs: Record<string, Record<string, string>> = {};
        const nextAnswers: Record<string, Record<string, string>> = {};
        for (const t of list) {
          if (t.application?.status === "NEEDS_REVISION") {
            const docMap: Record<string, string> = {};
            const reqDocs = parseStringArray(t.scholarship.requiredDocuments);
            for (const label of reqDocs) docMap[label] = "";
            for (const entry of parseDocumentLinks(t.application.documentLinksJson)) {
              docMap[entry.label] = entry.url;
            }
            nextDocs[t.scholarshipId] = docMap;

            const ansMap: Record<string, string> = {};
            for (const q of parseStringArray(t.scholarship.customQuestions)) ansMap[q] = "";
            for (const entry of parseAnswers(t.application.answersJson)) {
              ansMap[entry.question] = entry.answer;
            }
            nextAnswers[t.scholarshipId] = ansMap;
          }
        }
        setRevisionDocs(nextDocs);
        setRevisionAnswers(nextAnswers);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrackers();
  }, []);

  const toggleItem = async (trackerId: string, itemId: string, currentStatus: boolean) => {
    setTrackers((prev) =>
      prev.map((t) => {
        if (t.id !== trackerId) return t;
        const updatedItems = t.checklistItems.map((item) =>
          item.id === itemId ? { ...item, isCompleted: !currentStatus } : item
        );
        const completedCount = updatedItems.filter((i) => i.isCompleted).length;
        const newPct =
          updatedItems.length > 0
            ? Math.round((completedCount / updatedItems.length) * 100)
            : 0;
        return {
          ...t,
          progressPercentage: newPct,
          checklistItems: updatedItems,
        };
      })
    );

    try {
      const res = await fetch(`/api/trackers/${trackerId}/checklist/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: !currentStatus }),
      });
      const data = await res.json();
      if (data.tracker) {
        setTrackers((prev) =>
          prev.map((t) =>
            t.id === trackerId ? { ...data.tracker, application: t.application } : t
          )
        );
      }
    } catch (err) {
      console.error("Failed to update checklist item:", err);
      fetchTrackers();
    }
  };

  const handleAddItem = async (trackerId: string) => {
    const title = newItemTitle[trackerId];
    if (!title || title.trim() === "") return;

    try {
      const res = await fetch(`/api/trackers/${trackerId}/checklist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json();
      if (data.tracker) {
        setTrackers((prev) =>
          prev.map((t) =>
            t.id === trackerId ? { ...data.tracker, application: t.application } : t
          )
        );
        setNewItemTitle((prev) => ({ ...prev, [trackerId]: "" }));
      }
    } catch (err) {
      console.error("Failed to add checklist item:", err);
    }
  };

  const handleResubmitRevision = async (
    e: React.FormEvent,
    tracker: Tracker
  ) => {
    e.preventDefault();
    const scholarshipId = tracker.scholarshipId;
    setRevisionError((prev) => ({ ...prev, [scholarshipId]: "" }));
    setRevisionSuccess((prev) => ({ ...prev, [scholarshipId]: "" }));

    const docEntries = revisionDocs[scholarshipId] || {};
    const requiredDocs = parseStringArray(tracker.scholarship.requiredDocuments);
    const labels = requiredDocs.length > 0 ? requiredDocs : Object.keys(docEntries);

    for (const label of labels) {
      const url = (docEntries[label] || "").trim();
      if (!url || !isValidDocumentUrl(url)) {
        setRevisionError((prev) => ({
          ...prev,
          [scholarshipId]: `Please upload a file or enter a valid https:// link for "${label}".`,
        }));
        return;
      }
    }

    const metaMap = revisionUploadedMeta[scholarshipId] || {};
    const documentLinks = labels.map((label) => {
      const url = (docEntries[label] || "").trim();
      const meta = metaMap[label];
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
      return { label, url };
    });

    const answerEntries = revisionAnswers[scholarshipId] || {};
    const customQuestions = parseStringArray(tracker.scholarship.customQuestions);
    const answers = customQuestions.map((question) => ({
      question,
      answer: (answerEntries[question] || "").trim(),
    }));

    for (const entry of answers) {
      if (!entry.answer) {
        setRevisionError((prev) => ({
          ...prev,
          [scholarshipId]: `Please answer "${entry.question}".`,
        }));
        return;
      }
    }

    setResubmittingId(scholarshipId);
    try {
      const res = await fetch(`/api/scholarships/${scholarshipId}/apply`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentLinks, answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRevisionError((prev) => ({
          ...prev,
          [scholarshipId]: data.error || "Failed to resubmit updated links.",
        }));
        return;
      }

      setRevisionSuccess((prev) => ({
        ...prev,
        [scholarshipId]: "Updated document links submitted! Status returned to Submitted.",
      }));
      await fetchTrackers();
    } catch {
      setRevisionError((prev) => ({
        ...prev,
        [scholarshipId]: "Network error while updating document links.",
      }));
    } finally {
      setResubmittingId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4">
        {[1, 2].map((i) => (
          <div key={i} className="surface-card p-8 h-48 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-6 border-b border-[#E2E8F0]">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold uppercase tracking-wider rounded-full mb-2">
            <ChalkboardIcon className="w-4 h-4 text-[#0A4DA2]" />
            <span>Saved &amp; Applied</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
            Application Trackers &amp; Checklists
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-1 max-w-xl">
            Monitor direct scholarship evaluations, respond to document revision requests, join Official Scholar GCs, and track checklists.
          </p>
        </div>
        <Link
          href="/"
          className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 bg-[#0A4DA2] hover:bg-[#083D82] text-white font-semibold text-xs sm:text-sm rounded-full flex items-center justify-center gap-2 transition-colors"
        >
          <BackpackIcon className="w-4 h-4 text-white" />
          <span>Back to Predictive Feed</span>
        </Link>
      </div>

      {trackers.length === 0 ? (
        <div className="surface-card text-center py-14 px-6 max-w-md mx-auto space-y-3">
          <div className="w-12 h-12 bg-[#EFF6FF] rounded-full flex items-center justify-center mx-auto border border-[#BFDBFE] text-[#0A4DA2]">
            <ExamIcon className="w-6 h-6 text-[#0A4DA2]" />
          </div>
          <h2 className="text-base font-bold text-[#0F172A]">No Scholarships Being Tracked Yet</h2>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            Browse the Predictive Feed and click Save or Apply Directly on any scholarship to track your progress here.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 mt-3 min-h-[42px] px-5 py-2.5 bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs sm:text-sm font-semibold rounded-full transition-colors"
          >
            <span>Explore Scholarships</span>
            <ArrowUpRightIcon className="w-4 h-4 text-white" />
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {trackers.map((t) => {
            const pct = Math.round(t.progressPercentage);
            const isFinished = pct === 100;
            const completedCount = t.checklistItems.filter((i) => i.isCompleted).length;
            const app = t.application ?? null;
            const appMeta = app
              ? APPLICATION_STATUS_META[app.status] ?? {
                  label: app.status,
                  badgeClass: "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]",
                }
              : null;
            const isDirectInApp = t.scholarship.applicationMode === "DIRECT_IN_APP";
            const submittedLinks = app ? parseDocumentLinks(app.documentLinksJson) : [];
            const needsRevision = app?.status === "NEEDS_REVISION";
            const isAccepted = app?.status === "ACCEPTED";
            const officialGroupHref = t.scholarship.linkedGroup?.id
              ? `/groups/${t.scholarship.linkedGroup.id}`
              : "/groups";

            return (
              <article key={t.id} className="surface-card p-6 sm:p-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] rounded-full uppercase">
                        {t.scholarship.provider}
                      </span>
                      {isDirectInApp && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] rounded-full uppercase">
                          <ShieldCheckIcon className="w-3 h-3 text-[#0A4DA2]" />
                          Direct Application
                        </span>
                      )}
                      {app && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 bg-[#FEF9C3] border border-[#FDE047] text-[#854D0E] rounded-full tabular-nums-strict">
                          {app.matchScoreSnapshot}% Match Snapshot
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg sm:text-xl font-bold text-[#0F172A]">
                      {t.scholarship.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {t.scholarship.awardAmount && (
                        <span className="text-xs font-semibold text-[#475569] inline-block">
                          Award Coverage: {t.scholarship.awardAmount}
                        </span>
                      )}
                      {(() => {
                        const dl = formatDeadlineInfo(t.scholarship.deadlineDate);
                        return (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border tabular-nums-strict ${dl.badgeClass}`}
                          >
                            <span>{dl.label}</span>
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {appMeta ? (
                      <span
                        className={`text-xs font-bold px-3.5 py-1.5 rounded-full border ${appMeta.badgeClass}`}
                      >
                        {appMeta.label}
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-bold px-3 py-1.5 rounded-full border tabular-nums-strict ${
                          isFinished
                            ? "bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]"
                            : "bg-[#F1F5F9] border-[#E2E8F0] text-[#475569]"
                        }`}
                      >
                        {isFinished ? "Ready to Submit (100%)" : `${pct}% Prepared`}
                      </span>
                    )}

                    {!isDirectInApp && (
                      <a
                        href={t.scholarship.applicationLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-[#0A4DA2] hover:bg-[#083D82] rounded-full flex items-center gap-1 transition-colors"
                      >
                        <span>Portal</span>
                        <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Highlighted Provider Feedback Callout Box */}
                {app?.feedbackComment && (
                  <div
                    className={`p-4 rounded-xl border space-y-1 ${
                      needsRevision
                        ? "bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]"
                        : isAccepted
                          ? "bg-[#DCFCE7] border-[#86EFAC] text-[#166534]"
                          : "bg-[#EFF6FF] border-[#BFDBFE] text-[#0A4DA2]"
                    }`}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider">
                      Provider Evaluator Feedback
                    </p>
                    <p className="text-xs sm:text-sm font-medium leading-relaxed whitespace-pre-line">
                      {app.feedbackComment}
                    </p>
                  </div>
                )}

                {/* Prominent ACCEPTED Official Scholar GC Button */}
                {isAccepted && (
                  <div className="p-4 sm:p-5 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
                        Congratulations — Scholar Acceptance Confirmed
                      </p>
                      <p className="text-xs sm:text-sm text-[#166534]">
                        {t.scholarship.linkedGroup?.name
                          ? `You have been enrolled in "${t.scholarship.linkedGroup.name}".`
                          : "You have been accepted! Check your Official Scholar Group Chats."}
                      </p>
                    </div>
                    <Link
                      href={officialGroupHref}
                      className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
                    >
                      <UsersGroupIcon className="w-4 h-4 text-white" />
                      <span>Open Official Scholar GC</span>
                    </Link>
                  </div>
                )}

                {/* Resubmission Form when NEEDS_REVISION */}
                {needsRevision && app && (
                  <form
                    onSubmit={(e) => handleResubmitRevision(e, t)}
                    noValidate
                    className="p-5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-4"
                  >
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-[#92400E]">
                        Update Document Links &amp; Resubmit
                      </h3>
                      <p className="text-xs text-[#92400E]">
                        Upload updated PDF, JPG, PNG, or WebP files (max 5 MB each) or paste valid https:// links below.
                      </p>
                    </div>

                    <div className="space-y-3">
                      {(parseStringArray(t.scholarship.requiredDocuments).length > 0
                        ? parseStringArray(t.scholarship.requiredDocuments)
                        : submittedLinks.map((l) => l.label)
                      ).map((label, idx) => {
                        const val = revisionDocs[t.scholarshipId]?.[label] ?? "";
                        const inputId = `rev-doc-${t.id}-${idx}`;
                        return (
                          <div key={label} className="space-y-1">
                            <label
                              htmlFor={inputId}
                              className="block text-xs font-bold text-[#0F172A]"
                            >
                              {label} <span className="text-[#E8453C]">*</span>
                            </label>
                            <input
                              id={inputId}
                              type="url"
                              required
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              value={val}
                              placeholder="https://drive.google.com/file/d/..."
                              onChange={(e) =>
                                setRevisionDocs((prev) => ({
                                  ...prev,
                                  [t.scholarshipId]: {
                                    ...(prev[t.scholarshipId] || {}),
                                    [label]: e.target.value,
                                  },
                                }))
                              }
                              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FCD34D] bg-white text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#D97706]"
                            />
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                                disabled={Boolean(revisionUploading[`${t.scholarshipId}:${label}`])}
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  e.currentTarget.value = "";
                                  if (!f) return;
                                  const key = `${t.scholarshipId}:${label}`;
                                  setRevisionError((prev) => ({ ...prev, [t.scholarshipId]: "" }));
                                  setRevisionUploading((prev) => ({ ...prev, [key]: true }));
                                  try {
                                    const uploaded = await uploadApplicationDocument(f);
                                    setRevisionUploadedMeta((prev) => ({
                                      ...prev,
                                      [t.scholarshipId]: {
                                        ...(prev[t.scholarshipId] || {}),
                                        [label]: uploaded,
                                      },
                                    }));
                                    setRevisionDocs((prev) => ({
                                      ...prev,
                                      [t.scholarshipId]: {
                                        ...(prev[t.scholarshipId] || {}),
                                        [label]: uploaded.url,
                                      },
                                    }));
                                  } catch (err) {
                                    setRevisionError((prev) => ({
                                      ...prev,
                                      [t.scholarshipId]:
                                        err instanceof Error ? err.message : "Upload failed.",
                                    }));
                                  } finally {
                                    setRevisionUploading((prev) => ({ ...prev, [key]: false }));
                                  }
                                }}
                                className="block text-[11px] text-[#475569] file:mr-2 file:py-1.5 file:px-3 file:rounded-full file:border file:border-[#FCD34D] file:bg-white file:text-[11px] file:font-semibold file:text-[#92400E] hover:file:bg-[#FEF3C7] cursor-pointer"
                              />
                              {revisionUploadedMeta[t.scholarshipId]?.[label] && (
                                <span className="text-[11px] font-semibold text-[#15803D]">
                                  Uploaded: {revisionUploadedMeta[t.scholarshipId][label].fileName}
                                  {revisionUploadedMeta[t.scholarshipId][label].sizeBytes
                                    ? ` (${formatFileSize(revisionUploadedMeta[t.scholarshipId][label].sizeBytes)})`
                                    : ""}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {parseStringArray(t.scholarship.customQuestions).map((question, idx) => {
                        const ansVal = revisionAnswers[t.scholarshipId]?.[question] ?? "";
                        const textareaId = `rev-q-${t.id}-${idx}`;
                        return (
                          <div key={question} className="space-y-1">
                            <label
                              htmlFor={textareaId}
                              className="block text-xs font-bold text-[#0F172A]"
                            >
                              {question}
                            </label>
                            <textarea
                              id={textareaId}
                              rows={2}
                              value={ansVal}
                              onChange={(e) =>
                                setRevisionAnswers((prev) => ({
                                  ...prev,
                                  [t.scholarshipId]: {
                                    ...(prev[t.scholarshipId] || {}),
                                    [question]: e.target.value,
                                  },
                                }))
                              }
                              className="w-full px-3.5 py-2 rounded-xl border border-[#FCD34D] bg-white text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#D97706]"
                            />
                          </div>
                        );
                      })}
                    </div>

                    {revisionError[t.scholarshipId] && (
                      <p
                        role="alert"
                        className="text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
                      >
                        {revisionError[t.scholarshipId]}
                      </p>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={resubmittingId === t.scholarshipId}
                        className="min-h-[42px] px-5 py-2 rounded-full bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                      >
                        {resubmittingId === t.scholarshipId
                          ? "Resubmitting..."
                          : "Update Document Links & Resubmit"}
                      </button>
                    </div>
                  </form>
                )}

                {revisionSuccess[t.scholarshipId] && (
                  <p className="text-xs font-semibold text-[#15803D] bg-[#DCFCE7] border border-[#86EFAC] rounded-xl px-4 py-2.5">
                    {revisionSuccess[t.scholarshipId]}
                  </p>
                )}

                {/* Submitted Cloud Document Links Summary */}
                {app && submittedLinks.length > 0 && !needsRevision && (
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      Submitted Document Links
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {submittedLinks.map((doc) => (
                        <a
                          key={`${doc.label}-${doc.url}`}
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E2E8F0] hover:border-[#0A4DA2] text-xs font-semibold text-[#0A4DA2] transition-colors"
                        >
                          <span>{doc.label}</span>
                          <ArrowUpRightIcon className="w-3 h-3 text-current" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Checklist Section (shown whenever tracker checklist items exist) */}
                {t.checklistItems.length > 0 && (
                  <>
                    <div>
                      <div className="flex justify-between items-center text-xs text-[#475569] mb-1.5 font-semibold">
                        <span>Requirements Progress</span>
                        <span className="text-[#0A4DA2] font-bold tabular-nums-strict">
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full bg-[#F1F5F9] h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isFinished ? "bg-[#15803D]" : "bg-[#0A4DA2]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F172A] tabular-nums-strict">
                        <ExamIcon className="w-4 h-4 text-[#0A4DA2]" />
                        <span>
                          Document Checklist ({completedCount} / {t.checklistItems.length})
                        </span>
                      </div>

                      <div className="space-y-2">
                        {t.checklistItems.map((item) => (
                          <label
                            key={item.id}
                            className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors min-h-[44px] ${
                              item.isCompleted
                                ? "bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] line-through"
                                : "bg-white hover:bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={item.isCompleted}
                              onChange={() => toggleItem(t.id, item.id, item.isCompleted)}
                              className="h-4 w-4 accent-[#0A4DA2] rounded cursor-pointer"
                            />
                            <span className="text-xs sm:text-sm font-medium select-none flex-1">
                              {item.title}
                            </span>
                            {item.isCompleted && (
                              <CheckIcon className="w-4 h-4 text-[#15803D] shrink-0" />
                            )}
                          </label>
                        ))}
                      </div>

                      {!t.id.startsWith("app-") && (
                        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            aria-label={`Add custom requirement for ${t.scholarship.title}`}
                            placeholder="Add custom task (e.g. Essay Draft, Transcript)..."
                            value={newItemTitle[t.id] || ""}
                            onChange={(e) =>
                              setNewItemTitle((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddItem(t.id);
                              }
                            }}
                            className="flex-1 px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-full text-xs sm:text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2] min-h-[42px]"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddItem(t.id)}
                            className="min-h-[42px] px-5 py-2.5 bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] border border-[#FDE68A] text-xs font-bold rounded-full transition-colors shrink-0 cursor-pointer"
                          >
                            Add Item
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
