"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { InteractiveDotMatrix } from "@/components/motion/InteractiveDotMatrix";
import {
  ArrowUpRightIcon,
  ChevronLeftIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "@/components/OutlineIcons";
import {
  ProviderScholarshipModal,
  type ProviderScholarshipRecord,
  type OfficialGroupOption,
} from "./ProviderScholarshipModal";
import { ProviderBillingModal } from "./ProviderBillingModal";

type FilterTab = "ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED";

export function ProviderScholarshipsClient() {
  const [scholarships, setScholarships] = useState<ProviderScholarshipRecord[]>([]);
  const [verificationStatus, setVerificationStatus] = useState<string>("NONE");
  const [providerTier, setProviderTier] = useState<string>("FREE");
  const [annualExpiresAt, setAnnualExpiresAt] = useState<string | null>(null);
  const [campaignCredits, setCampaignCredits] = useState<number>(0);
  const [officialGroups, setOfficialGroups] = useState<OfficialGroupOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProviderScholarshipRecord | null>(null);
  const [billingModalOpen, setBillingModalOpen] = useState(false);
  const [billingTargetId, setBillingTargetId] = useState<string | undefined>(undefined);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadScholarships = useCallback(async () => {
    try {
      const res = await fetch("/api/provider/scholarships", { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Failed to load scholarships.");
      }
      const data = await res.json();
      setScholarships(data.scholarships ?? []);
      setVerificationStatus(data.verificationStatus ?? "NONE");
      setProviderTier(data.providerTier ?? "FREE");
      setAnnualExpiresAt(data.annualExpiresAt ?? null);
      setCampaignCredits(data.campaignCredits ?? 0);
      setOfficialGroups(data.officialGroups ?? []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scholarships.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScholarships();
  }, [loadScholarships]);

  const isVerified = verificationStatus === "VERIFIED";

  const handleToggleStatus = async (item: ProviderScholarshipRecord) => {
    setBusyId(item.id);
    setError("");
    try {
      const nextStatus = item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
      const res = await fetch(`/api/provider/scholarships/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to update status.");
      loadScholarships();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleArchive = async (item: ProviderScholarshipRecord) => {
    setBusyId(item.id);
    setError("");
    try {
      const res = await fetch(`/api/provider/scholarships/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: !item.isArchived }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to update archive status.");
      loadScholarships();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archive toggle failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError("");
    try {
      const res = await fetch(`/api/provider/scholarships/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to delete scholarship.");
      setConfirmDeleteId(null);
      loadScholarships();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = scholarships.filter((item) => {
    if (tab === "PUBLISHED" && (item.status !== "PUBLISHED" || item.isArchived)) return false;
    if (tab === "DRAFT" && (item.status !== "DRAFT" || item.isArchived)) return false;
    if (tab === "ARCHIVED" && !item.isArchived) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.awardAmount ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const counts = {
    ALL: scholarships.length,
    PUBLISHED: scholarships.filter((s) => s.status === "PUBLISHED" && !s.isArchived).length,
    DRAFT: scholarships.filter((s) => s.status === "DRAFT" && !s.isArchived).length,
    ARCHIVED: scholarships.filter((s) => s.isArchived).length,
  };

  return (
    <div className="relative overflow-hidden flex-1 bg-[#F4F8FF]">
      <InteractiveDotMatrix />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Header */}
        <header className="surface-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Link
              href="/provider"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0A4DA2] hover:underline"
            >
              <ChevronLeftIcon className="w-3.5 h-3.5" />
              Back to Provider Portal
            </Link>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              My Scholarships
            </h1>
            <p className="text-xs sm:text-sm text-[#475569]">
              Create, edit, publish, or archive scholarship listings managed by your organization.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            + New Scholarship
          </button>
        </header>

        {/* Verification Notice if not VERIFIED */}
        {!loading && !isVerified && (
          <div className="surface-card p-4 border-l-4 border-l-[#D97706] bg-[#FEF9C3] text-[#854D0E] text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3">
            <span>
              <strong>Organization Verification ({verificationStatus}):</strong> New or edited grants
              remain as Drafts until an Iskolarium Admin approves your organization.
            </span>
            {verificationStatus === "REJECTED" && (
              <Link
                href="/onboarding/role"
                className="font-bold underline text-[#B91C1C]"
              >
                Resubmit Verification →
              </Link>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="surface-card p-4 border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs sm:text-sm font-semibold"
          >
            {error}
          </div>
        )}

        {/* Filter Toolbar */}
        <div className="surface-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter grants by status">
            {(["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"] as FilterTab[]).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer tabular-nums-strict ${
                  tab === t
                    ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                    : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]"
                }`}
              >
                {t === "ALL"
                  ? `All (${counts.ALL})`
                  : t === "PUBLISHED"
                    ? `Published (${counts.PUBLISHED})`
                    : t === "DRAFT"
                      ? `Drafts (${counts.DRAFT})`
                      : `Archived (${counts.ARCHIVED})`}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <SearchIcon className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search my scholarships"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or award..."
              className="w-full min-h-[38px] pl-9 pr-4 py-1.5 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0A4DA2]"
            />
          </div>
        </div>

        {/* Scholarship List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 surface-card animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="surface-card p-12 text-center space-y-3">
            <p className="text-sm text-[#64748B]">
              No scholarships found for the current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
              className="px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold cursor-pointer"
            >
              + Create Scholarship
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const isBusy = busyId === item.id;
              return (
                <article
                  key={item.id}
                  className={`surface-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 ${
                    item.isArchived ? "opacity-80" : ""
                  }`}
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.isArchived ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]">
                          Archived
                        </span>
                      ) : item.status === "PUBLISHED" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                          <ShieldCheckIcon className="w-3 h-3" />
                          Published Live
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]">
                          Draft
                        </span>
                      )}

                      {item.applicationMode === "DIRECT_IN_APP" && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]">
                          Direct Apply
                        </span>
                      )}

                      {item.criteria?.minGwa != null && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] tabular-nums-strict">
                          Min GWA: {item.criteria.minGwa.toFixed(2)}
                        </span>
                      )}
                      {item.criteria?.maxIncomeBracket && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] uppercase">
                          Income: {item.criteria.maxIncomeBracket}
                        </span>
                      )}
                    </div>

                    <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
                      {item.title}
                    </h2>

                    <p className="text-xs sm:text-sm text-[#475569] line-clamp-2">
                      {item.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] pt-1 tabular-nums-strict">
                      <span>
                        Award:{" "}
                        <strong className="text-[#0F172A]">
                          {item.awardAmount || "Unspecified"}
                        </strong>
                      </span>
                      <span>
                        Deadline:{" "}
                        <strong className="text-[#0F172A]">
                          {item.deadlineDate
                            ? new Date(item.deadlineDate).toLocaleDateString()
                            : "Rolling"}
                        </strong>
                      </span>
                      <span>
                        Views: <strong className="text-[#0A4DA2]">{item.viewsCount}</strong>
                      </span>
                      <span>
                        Trackers:{" "}
                        <strong className="text-[#15803D]">
                          {item._count?.trackers ?? 0}
                        </strong>
                      </span>
                      {(item.applicationMode === "DIRECT_IN_APP" ||
                        (item._count?.applications ?? 0) > 0) && (
                        <span>
                          Applicants:{" "}
                          <strong className="text-[#0A4DA2]">
                            {item._count?.applications ?? 0}
                          </strong>
                        </span>
                      )}
                      {item.linkedGroup && (
                        <span>
                          GC:{" "}
                          <strong className="text-[#15803D]">
                            {item.linkedGroup.name}
                          </strong>
                        </span>
                      )}
                      <a
                        href={item.applicationLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0A4DA2] font-semibold hover:underline"
                      >
                        Apply URL
                        <ArrowUpRightIcon className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(item.applicationMode === "DIRECT_IN_APP" ||
                      (item._count?.applications ?? 0) > 0) && (
                      <Link
                        href={`/provider/scholarships/${item.id}/applications`}
                        className="px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold transition-colors"
                      >
                        Review Applicants ({item._count?.applications ?? 0})
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingItem(item);
                        setModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-full border border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-xs font-semibold text-[#0F172A] cursor-pointer"
                    >
                      Edit
                    </button>

                    {!item.isArchived && isVerified && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(item)}
                        className={`px-4 py-2 rounded-full text-xs font-bold border cursor-pointer ${
                          item.status === "PUBLISHED"
                            ? "bg-[#FEF9C3] border-[#FDE047] text-[#854D0E] hover:bg-[#FEF08A]"
                            : "bg-[#DCFCE7] border-[#86EFAC] text-[#15803D] hover:bg-[#BBF7D0]"
                        }`}
                      >
                        {item.status === "PUBLISHED" ? "Unpublish" : "Publish Live"}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleArchive(item)}
                      className="px-4 py-2 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#E2E8F0] text-xs font-semibold text-[#334155] cursor-pointer"
                    >
                      {item.isArchived ? "Restore" : "Archive"}
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(item.id)}
                          className="px-3.5 py-2 rounded-full bg-[#E8453C] hover:bg-[#CF342B] text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-2 rounded-full border border-[#CBD5E1] bg-white text-xs font-semibold text-[#475569] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="px-4 py-2 rounded-full border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#B91C1C] cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ProviderScholarshipModal
        open={modalOpen}
        isVerified={isVerified}
        providerTier={providerTier}
        annualExpiresAt={annualExpiresAt}
        campaignCredits={campaignCredits}
        officialGroups={officialGroups}
        initialItem={editingItem}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSaved={loadScholarships}
        onOpenBilling={(targetId) => {
          setBillingTargetId(targetId);
          setBillingModalOpen(true);
        }}
      />

      <ProviderBillingModal
        open={billingModalOpen}
        isVerified={isVerified}
        providerTier={providerTier}
        campaignCredits={campaignCredits}
        targetScholarshipId={billingTargetId}
        onClose={() => setBillingModalOpen(false)}
      />
    </div>
  );
}
