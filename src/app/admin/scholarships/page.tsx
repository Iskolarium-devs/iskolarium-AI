"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BackpackIcon,
  ShieldCheckIcon,
  SlidersIcon,
  UploadIcon,
  LinkIcon,
  CheckIcon,
} from "@/components/OutlineIcons";

interface Criteria {
  id?: string;
  minGwa: number | null;
  targetUniversity: string | null;
  targetProgram: string | null;
  targetCity: string | null;
  maxIncomeBracket: string | null;
  sourceUrl?: string | null;
}

interface Scholarship {
  id: string;
  title: string;
  provider: string;
  description: string;
  awardAmount: string | null;
  deadlineDate: string | null;
  applicationLink: string;
  status: "DRAFT" | "PUBLISHED";
  sourceUrl?: string | null;
  aiConfidenceScore?: number | null;
  criteria: Criteria | null;
  createdAt: string;
}

async function compressImage(file: File, maxWidth = 1024, quality = 0.7): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = maxWidth / img.width;
      canvas.width = scale < 1 ? maxWidth : img.width;
      canvas.height = scale < 1 ? img.height * scale : img.height;

      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
  });
}

function getConfidenceBarColor(score: number): string {
  if (score >= 80) return "bg-[#15803D]";
  if (score >= 60) return "bg-[#D97706]";
  return "bg-[#E8453C]";
}

function getConfidenceTextColor(score: number): string {
  if (score >= 80) return "text-[#15803D]";
  if (score >= 60) return "text-[#92400E]";
  return "text-[#B91C1C]";
}

export default function AdminScholarshipsPage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL");

  // Form fields
  const [title, setTitle] = useState("");
  const [provider, setProvider] = useState("");
  const [description, setDescription] = useState("");
  const [awardAmount, setAwardAmount] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [applicationLink, setApplicationLink] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");

  // Criteria fields
  const [minGwa, setMinGwa] = useState("");
  const [targetUniversity, setTargetUniversity] = useState("");
  const [targetProgram, setTargetProgram] = useState("");
  const [targetCity, setTargetCity] = useState("");
  const [maxIncomeBracket, setMaxIncomeBracket] = useState("");

  // Multimodal Ingestion Engine state
  const [ingestTab, setIngestTab] = useState<"url" | "image">("url");
  const [ingestUrl, setIngestUrl] = useState("");
  const [ingestImageBase64, setIngestImageBase64] = useState<string | null>(null);
  const [ingestImageName, setIngestImageName] = useState("");
  const [ingestLoading, setIngestLoading] = useState(false);
  const [ingestResult, setIngestResult] = useState<Record<string, unknown> | null>(null);
  const [ingestError, setIngestError] = useState("");

  const router = useRouter();

  const fetchScholarships = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/scholarships");
      if (res.status === 403) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (data.scholarships) {
        setScholarships(data.scholarships);
      }
    } catch (err) {
      console.error(err);
      setError("Failed to load scholarships");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScholarships();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle("");
    setProvider("");
    setDescription("");
    setAwardAmount("");
    setDeadlineDate("");
    setApplicationLink("");
    setStatus("DRAFT");
    setMinGwa("");
    setTargetUniversity("");
    setTargetProgram("");
    setTargetCity("");
    setMaxIncomeBracket("");
    setShowModal(true);
  };

  const openEditModal = (s: Scholarship) => {
    setEditingId(s.id);
    setTitle(s.title);
    setProvider(s.provider);
    setDescription(s.description);
    setAwardAmount(s.awardAmount || "");
    setDeadlineDate(s.deadlineDate ? s.deadlineDate.split("T")[0] : "");
    setApplicationLink(s.applicationLink);
    setStatus(s.status);
    setMinGwa(s.criteria?.minGwa != null ? String(s.criteria.minGwa) : "");
    setTargetUniversity(s.criteria?.targetUniversity || "");
    setTargetProgram(s.criteria?.targetProgram || "");
    setTargetCity(s.criteria?.targetCity || "");
    setMaxIncomeBracket(s.criteria?.maxIncomeBracket || "");
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        title,
        provider,
        description,
        awardAmount: awardAmount || null,
        deadlineDate: deadlineDate ? new Date(deadlineDate).toISOString() : null,
        applicationLink,
        status,
        criteria: {
          minGwa: minGwa ? parseFloat(minGwa) : null,
          targetUniversity: targetUniversity || null,
          targetProgram: targetProgram || null,
          targetCity: targetCity || null,
          maxIncomeBracket: maxIncomeBracket || null,
        },
      };

      const url = editingId ? `/api/scholarships/${editingId}` : "/api/scholarships";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error("Failed to save scholarship");
      }

      setShowModal(false);
      fetchScholarships();
    } catch (err: unknown) {
      if (err instanceof Error) {
        alert(err.message);
      }
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this scholarship?")) return;
    try {
      const res = await fetch(`/api/scholarships/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchScholarships();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleQuickApprove = async (s: Scholarship) => {
    try {
      const res = await fetch(`/api/scholarships/${s.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: s.title,
          provider: s.provider,
          description: s.description,
          awardAmount: s.awardAmount,
          deadlineDate: s.deadlineDate,
          applicationLink: s.applicationLink,
          status: "PUBLISHED",
          criteria: s.criteria,
        }),
      });
      if (res.ok) {
        fetchScholarships();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIngestImageName(file.name);
    try {
      const compressedBase64 = await compressImage(file);
      setIngestImageBase64(compressedBase64);
    } catch (err) {
      console.error("Failed to compress image:", err);
    }
  };

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngestLoading(true);
    setIngestError("");
    setIngestResult(null);

    try {
      const payload =
        ingestTab === "url"
          ? { url: ingestUrl }
          : { imageBase64: ingestImageBase64, mimeType: "image/jpeg" };

      const res = await fetch("/api/admin/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Ingestion failed.");
      }

      setIngestResult(data);
      fetchScholarships();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setIngestError(msg);
    } finally {
      setIngestLoading(false);
    }
  };

  const filteredScholarships = scholarships.filter((s) => {
    if (statusFilter === "ALL") return true;
    return s.status === statusFilter;
  });

  const draftCount = scholarships.filter((s) => s.status === "DRAFT").length;
  const publishedCount = scholarships.filter((s) => s.status === "PUBLISHED").length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 text-[#0F172A]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-[#E2E8F0]">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold uppercase tracking-wider mb-2">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-[#0A4DA2]" />
            <span>Admin Review Queue &amp; Ingestion</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
            Scholarship Triage &amp; AI Confidence Queue
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-1">
            Inspect Gemini extraction confidence scores, edit localized criteria, and publish verified grants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/dashboard"
            className="min-h-[40px] px-4 py-2 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F172A] text-[#0F172A] text-xs font-semibold flex items-center justify-center transition-colors"
          >
            Operations Dashboard
          </Link>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[40px] px-5 py-2 bg-[#0A4DA2] hover:bg-[#083D82] text-white font-semibold text-xs sm:text-sm rounded-full flex items-center gap-2 transition-colors cursor-pointer"
          >
            <BackpackIcon className="w-4 h-4 text-white" />
            <span>New Manual Entry</span>
          </button>
        </div>
      </div>

      {/* Multimodal AI Ingestion Engine */}
      <section className="surface-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#0A4DA2] shrink-0">
              <SlidersIcon className="w-5 h-5 text-[#0A4DA2]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Multimodal Extraction Engine
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Parses bulletin URLs or scholarship flyer screenshots into structured drafts with AI confidence scoring.
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="flex rounded-full bg-[#F1F5F9] p-1 border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => {
                setIngestTab("url");
                setIngestResult(null);
                setIngestError("");
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                ingestTab === "url"
                  ? "bg-white text-[#0A4DA2] border border-[#E2E8F0] font-bold"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>URL Ingestion</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIngestTab("image");
                setIngestResult(null);
                setIngestError("");
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                ingestTab === "image"
                  ? "bg-white text-[#0A4DA2] border border-[#E2E8F0] font-bold"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <UploadIcon className="w-3.5 h-3.5" />
              <span>Screenshot / Flyer</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleIngest} className="space-y-4">
          {ingestTab === "url" ? (
            <div>
              <label
                htmlFor="input-ingest-url"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Announcement URL
              </label>
              <input
                id="input-ingest-url"
                name="ingestUrl"
                type="url"
                required
                value={ingestUrl}
                onChange={(e) => setIngestUrl(e.target.value)}
                placeholder="https://ched.gov.ph/..."
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
              />
            </div>
          ) : (
            <div>
              <label
                htmlFor="input-ingest-image"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
                Upload Announcement Flyer / Memo Screenshot
              </label>
              <label className="relative flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed border-[#CBD5E1] hover:border-[#0A4DA2] bg-[#F8FAFC] transition-colors cursor-pointer">
                <input
                  id="input-ingest-image"
                  name="ingestImage"
                  type="file"
                  accept="image/*"
                  required
                  onChange={handleImageFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <div className="w-11 h-11 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0A4DA2] mb-2">
                  <UploadIcon className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-[#0F172A]">
                  {ingestImageName || "Click or drop a screenshot of a scholarship memo"}
                </span>
                <span className="text-[11px] text-[#64748B] mt-1">
                  PNG, JPG, or WEBP up to 5MB (auto-compressed on client)
                </span>
              </label>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={ingestLoading}
              className="min-h-[42px] px-6 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {ingestLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Extracting Multimodal Data...</span>
                </>
              ) : (
                <>
                  <ShieldCheckIcon className="w-4 h-4 text-white" />
                  <span>Execute Extraction</span>
                </>
              )}
            </button>
          </div>
        </form>

        {ingestError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-semibold"
          >
            Error: {ingestError}
          </div>
        )}

        {ingestResult && (
          <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5">
                <ShieldCheckIcon className="w-4 h-4 text-[#0A4DA2]" />
                <span>Extracted Record Preview</span>
              </span>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full border tabular-nums-strict ${
                  ingestResult.status === "PUBLISHED"
                    ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                    : "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]"
                }`}
              >
                Status: {String(ingestResult.status)} · Confidence: {String(ingestResult.confidenceScore)}%
              </span>
            </div>

            <pre className="text-xs text-[#0F172A] font-mono overflow-x-auto p-4 rounded-xl bg-white border border-[#E2E8F0] leading-relaxed">
              {JSON.stringify(ingestResult, null, 2)}
            </pre>
          </div>
        )}
      </section>

      {/* Review Queue & Triage View */}
      <section className="surface-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
          <div>
            <h2 className="text-base font-bold text-[#0F172A] tabular-nums-strict">
              Review Queue ({filteredScholarships.length})
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Triage DRAFT submissions with AI Confidence bars and publish verified records.
            </p>
          </div>

          {/* Status Filter Pills */}
          <div className="flex rounded-full bg-[#F1F5F9] p-1 border border-[#E2E8F0] tabular-nums-strict">
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === "ALL"
                  ? "bg-white text-[#0A4DA2] border border-[#E2E8F0] font-bold"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              All ({scholarships.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("DRAFT")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === "DRAFT"
                  ? "bg-white text-[#92400E] border border-[#E2E8F0] font-bold"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Drafts ({draftCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("PUBLISHED")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === "PUBLISHED"
                  ? "bg-white text-[#15803D] border border-[#E2E8F0] font-bold"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Published ({publishedCount})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-16 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="p-6 text-center text-[#B91C1C] text-xs font-semibold">
            {error}
          </div>
        ) : filteredScholarships.length === 0 ? (
          <div className="p-12 text-center text-[#64748B] text-xs">
            No scholarships found matching this filter.
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Card Triage View */}
            <div className="grid grid-cols-1 gap-3.5 md:hidden">
              {filteredScholarships.map((s) => (
                <article
                  key={s.id}
                  className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F172A]">{s.title}</p>
                      <p className="text-[11px] text-[#64748B]">{s.provider}</p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border shrink-0 ${
                        s.status === "PUBLISHED"
                          ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                          : "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]"
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>

                  {/* AI Confidence Progress Bar */}
                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#475569]">AI Confidence Score</span>
                      <span
                        className={`font-bold tabular-nums-strict ${
                          s.aiConfidenceScore != null
                            ? getConfidenceTextColor(s.aiConfidenceScore)
                            : "text-[#64748B]"
                        }`}
                      >
                        {s.aiConfidenceScore != null ? `${s.aiConfidenceScore}%` : "Manual"}
                      </span>
                    </div>
                    {s.aiConfidenceScore != null && (
                      <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${getConfidenceBarColor(s.aiConfidenceScore)}`}
                          style={{ width: `${s.aiConfidenceScore}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
                    <span className="tabular-nums-strict">
                      {s.criteria?.minGwa ? `Min GWA: ${s.criteria.minGwa}` : "Any GWA"}
                      {s.criteria?.targetProgram ? ` · ${s.criteria.targetProgram}` : ""}
                    </span>
                    <span className="tabular-nums-strict">
                      {s.deadlineDate ? new Date(s.deadlineDate).toLocaleDateString() : "Rolling"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {s.status === "DRAFT" && (
                      <button
                        type="button"
                        onClick={() => handleQuickApprove(s)}
                        className="flex-1 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#15803D] bg-[#DCFCE7] hover:bg-[#BBF7D0] rounded-full border border-[#86EFAC] transition-colors cursor-pointer flex items-center justify-center gap-1"
                      >
                        <CheckIcon className="w-3.5 h-3.5 text-current" />
                        <span>Approve &amp; Publish</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(s)}
                      className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] bg-white hover:bg-[#F8FAFC] rounded-full border border-[#CBD5E1] transition-colors cursor-pointer"
                    >
                      Edit Criteria
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.id)}
                      className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-full border border-[#FECACA] transition-colors cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop Tabular Triage View */}
            <div className="hidden md:block overflow-x-auto" data-lenis-prevent>
              <table className="w-full text-left text-xs">
                <caption className="sr-only">
                  Scholarship review queue with status, AI confidence scores, criteria, and triage actions
                </caption>
                <thead className="bg-[#F8FAFC] text-[#475569] uppercase tracking-wider border-y border-[#E2E8F0]">
                  <tr>
                    <th scope="col" className="py-3.5 px-4 font-bold">
                      Title &amp; Provider
                    </th>
                    <th scope="col" className="py-3.5 px-4 font-bold">
                      Status
                    </th>
                    <th scope="col" className="py-3.5 px-4 font-bold">
                      AI Confidence
                    </th>
                    <th scope="col" className="py-3.5 px-4 font-bold">
                      Criteria
                    </th>
                    <th scope="col" className="py-3.5 px-4 font-bold">
                      Deadline
                    </th>
                    <th scope="col" className="py-3.5 px-4 font-bold text-right">
                      Triage Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredScholarships.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-4 px-4 max-w-[240px]">
                        <div className="font-bold text-[#0F172A] truncate">{s.title}</div>
                        <div className="text-[11px] text-[#64748B] truncate">{s.provider}</div>
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                            s.status === "PUBLISHED"
                              ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                              : "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]"
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-4 px-4 min-w-[150px]">
                        {s.aiConfidenceScore != null ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span
                                className={`font-bold tabular-nums-strict ${getConfidenceTextColor(
                                  s.aiConfidenceScore
                                )}`}
                              >
                                {s.aiConfidenceScore}%
                              </span>
                            </div>
                            <div
                              className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden"
                              role="progressbar"
                              aria-valuenow={s.aiConfidenceScore}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-label={`AI Confidence Score ${s.aiConfidenceScore}%`}
                            >
                              <div
                                className={`h-full rounded-full ${getConfidenceBarColor(
                                  s.aiConfidenceScore
                                )}`}
                                style={{ width: `${s.aiConfidenceScore}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-[#64748B] font-medium">Manual Entry</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-[#475569] max-w-[200px]">
                        <div className="truncate tabular-nums-strict">
                          {s.criteria?.minGwa ? `GWA: ${s.criteria.minGwa}` : "Any GWA"}
                          {s.criteria?.maxIncomeBracket
                            ? ` · ${s.criteria.maxIncomeBracket}`
                            : ""}
                          {s.criteria?.targetProgram ? ` · ${s.criteria.targetProgram}` : ""}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-[#475569] whitespace-nowrap tabular-nums-strict">
                        {s.deadlineDate
                          ? new Date(s.deadlineDate).toLocaleDateString()
                          : "Rolling"}
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {s.status === "DRAFT" && (
                            <button
                              type="button"
                              onClick={() => handleQuickApprove(s)}
                              className="px-3 py-1.5 text-[11px] font-bold text-[#15803D] bg-[#DCFCE7] hover:bg-[#BBF7D0] rounded-full border border-[#86EFAC] transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <CheckIcon className="w-3 h-3 text-current" />
                              <span>Approve &amp; Publish</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            className="px-3 py-1.5 text-[11px] font-semibold text-[#0F172A] bg-white hover:bg-[#F8FAFC] rounded-full border border-[#CBD5E1] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Edit Criteria
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s.id)}
                            className="px-3 py-1.5 text-[11px] font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-full border border-[#FECACA] transition-colors cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Manual Edit / Create Criteria Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto space-y-6 border border-[#E2E8F0] shadow-xl"
            data-lenis-prevent
          >
            <div className="flex justify-between items-center border-b border-[#E2E8F0] pb-4">
              <h2 id="admin-modal-title" className="text-base font-bold text-[#0F172A]">
                {editingId ? "Edit Scholarship & Criteria" : "Create Manual Scholarship"}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center text-lg font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label
                  htmlFor="admin-title"
                  className="block font-semibold text-[#0F172A] mb-1"
                >
                  Title <span className="text-[#E8453C]">*</span>
                </label>
                <input
                  id="admin-title"
                  name="title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-provider"
                  className="block font-semibold text-[#0F172A] mb-1"
                >
                  Provider <span className="text-[#E8453C]">*</span>
                </label>
                <input
                  id="admin-provider"
                  name="provider"
                  type="text"
                  required
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-description"
                  className="block font-semibold text-[#0F172A] mb-1"
                >
                  Description <span className="text-[#E8453C]">*</span>
                </label>
                <textarea
                  id="admin-description"
                  name="description"
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="admin-award"
                    className="block font-semibold text-[#0F172A] mb-1"
                  >
                    Award Value
                  </label>
                  <input
                    id="admin-award"
                    name="awardAmount"
                    type="text"
                    value={awardAmount}
                    onChange={(e) => setAwardAmount(e.target.value)}
                    placeholder="₱50,000 / year"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-deadline"
                    className="block font-semibold text-[#0F172A] mb-1"
                  >
                    Deadline Date
                  </label>
                  <input
                    id="admin-deadline"
                    name="deadlineDate"
                    type="date"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-status"
                    className="block font-semibold text-[#0F172A] mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="admin-status"
                    name="status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "DRAFT" | "PUBLISHED")}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Published</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-link"
                  className="block font-semibold text-[#0F172A] mb-1"
                >
                  Application Link <span className="text-[#E8453C]">*</span>
                </label>
                <input
                  id="admin-link"
                  name="applicationLink"
                  type="url"
                  required
                  value={applicationLink}
                  onChange={(e) => setApplicationLink(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>

              {/* Eligibility Criteria */}
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="font-bold text-[#0F172A] uppercase tracking-wider">
                  Eligibility Criteria (Optional)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="admin-gwa" className="block text-[#475569] font-medium mb-1">
                      Minimum GWA
                    </label>
                    <input
                      id="admin-gwa"
                      name="minGwa"
                      type="number"
                      step="0.01"
                      value={minGwa}
                      onChange={(e) => setMinGwa(e.target.value)}
                      placeholder="1.75"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2] tabular-nums-strict"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-income" className="block text-[#475569] font-medium mb-1">
                      Max Income Tier
                    </label>
                    <select
                      id="admin-income"
                      name="maxIncomeBracket"
                      value={maxIncomeBracket}
                      onChange={(e) => setMaxIncomeBracket(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                    >
                      <option value="">Any Income</option>
                      <option value="LOW">LOW</option>
                      <option value="MIDDLE">MIDDLE</option>
                      <option value="HIGH">HIGH</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="admin-program" className="block text-[#475569] font-medium mb-1">
                      Target Program
                    </label>
                    <input
                      id="admin-program"
                      name="targetProgram"
                      type="text"
                      value={targetProgram}
                      onChange={(e) => setTargetProgram(e.target.value)}
                      placeholder="BSCS, BSIT, Engineering"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-city" className="block text-[#475569] font-medium mb-1">
                      Residency / City
                    </label>
                    <input
                      id="admin-city"
                      name="targetCity"
                      type="text"
                      value={targetCity}
                      onChange={(e) => setTargetCity(e.target.value)}
                      placeholder="Any or e.g. Batangas"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="admin-uni" className="block text-[#475569] font-medium mb-1">
                      Target University
                    </label>
                    <input
                      id="admin-uni"
                      name="targetUniversity"
                      type="text"
                      value={targetUniversity}
                      onChange={(e) => setTargetUniversity(e.target.value)}
                      placeholder="Any or e.g. BatStateU"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-full border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
