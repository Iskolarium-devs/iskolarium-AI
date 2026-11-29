"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { InteractiveDotMatrix } from "@/components/motion/InteractiveDotMatrix";
import {
  ArrowUpRightIcon,
  CheckIcon,
  GraduationCapIcon,
  LinkIcon,
  ShieldCheckIcon,
  UsersGroupIcon,
} from "@/components/OutlineIcons";
import {
  ProviderScholarshipModal,
  type ProviderScholarshipRecord,
} from "./ProviderScholarshipModal";
import { ProviderBillingModal } from "./ProviderBillingModal";

gsap.registerPlugin(useGSAP);

interface ProviderOverviewData {
  provider: {
    id: string;
    name: string;
    email: string;
    organizationName: string | null;
    organizationType: string | null;
    officialWebsiteUrl: string | null;
    verificationProofUrl: string | null;
    verificationStatus: string;
    providerTier?: string;
    annualExpiresAt?: string | null;
    campaignCredits?: number;
  };
  stats: {
    totalGrants: number;
    publishedGrants: number;
    draftGrants: number;
    archivedGrants: number;
    totalViews: number;
    totalTrackers: number;
    totalApplications?: number;
    officialGroupsCount: number;
    officialGroupMembersCount: number;
  };
  scholarships: ProviderScholarshipRecord[];
  officialGroups: {
    id: string;
    name: string;
    description: string | null;
    inviteCode: string;
    category: string;
    announcementOnly: boolean;
    isOfficialProvider: boolean;
    isPrivate?: boolean;
    createdAt: string;
    memberCount: number;
    messageCount: number;
  }[];
}

export function ProviderPortalClient() {
  const [data, setData] = useState<ProviderOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [scholarshipModalOpen, setScholarshipModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProviderScholarshipRecord | null>(null);

  // PayMongo billing modal + query notice
  const [billingModalOpen, setBillingModalOpen] = useState(false);
  const [billingTargetId, setBillingTargetId] = useState<string | undefined>(undefined);
  const [billingNotice, setBillingNotice] = useState<"success" | "cancelled" | null>(null);

  // Official GC creation modal state
  const gcDialogRef = useRef<HTMLDialogElement | null>(null);
  const gcDialogTitleId = useId();
  const [gcModalOpen, setGcModalOpen] = useState(false);
  const [gcName, setGcName] = useState("");
  const [gcDesc, setGcDesc] = useState("");
  const [gcCategory, setGcCategory] = useState("General");
  const [gcAnnounceOnly, setGcAnnounceOnly] = useState(true);
  const [gcIsPrivate, setGcIsPrivate] = useState(false);
  const [gcCreating, setGcCreating] = useState(false);
  const [gcError, setGcError] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/provider/overview", { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Failed to load Provider Portal.");
      }
      const json = (await res.json()) as ProviderOverviewData;
      setData(json);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Provider Portal.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const b = params.get("billing");
      if (b === "success" || b === "cancelled") {
        setBillingNotice(b);
      }
    }
  }, [fetchOverview]);

  useEffect(() => {
    const d = gcDialogRef.current;
    if (!d) return;
    if (gcModalOpen && !d.open) {
      d.showModal();
    } else if (!gcModalOpen && d.open) {
      d.close();
    }
  }, [gcModalOpen]);

  useGSAP(
    () => {
      if (!data || !containerRef.current) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const cards = containerRef.current?.querySelectorAll(".provider-stagger");
        if (cards && cards.length > 0) {
          gsap.fromTo(
            cards,
            { opacity: 0, y: 12 },
            {
              opacity: 1,
              y: 0,
              duration: 0.4,
              stagger: 0.06,
              ease: "power3.out",
              clearProps: "transform",
            }
          );
        }
      });
      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [Boolean(data)] }
  );

  const handleCreateOfficialGc = async (e: React.FormEvent) => {
    e.preventDefault();
    setGcError("");
    if (!gcName.trim()) {
      setGcError("Circle name is required.");
      return;
    }
    setGcCreating(true);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: gcName.trim(),
          description: gcDesc.trim() || undefined,
          category: gcCategory,
          announcementOnly: gcAnnounceOnly,
          isPrivate: gcIsPrivate,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Unable to create Official GC.");
      }
      setGcModalOpen(false);
      setGcName("");
      setGcDesc("");
      setGcAnnounceOnly(true);
      setGcIsPrivate(false);
      fetchOverview();
    } catch (err) {
      setGcError(err instanceof Error ? err.message : "Failed to create group.");
    } finally {
      setGcCreating(false);
    }
  };

  const handleCopyInvite = (inviteCode: string) => {
    const url = `${window.location.origin}/groups/join?code=${inviteCode}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedCode(inviteCode);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const isVerified = data?.provider.verificationStatus === "VERIFIED";
  const status = data?.provider.verificationStatus ?? "NONE";

  return (
    <div ref={containerRef} className="relative overflow-hidden flex-1 bg-[#F4F8FF]">
      <InteractiveDotMatrix />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {loading ? (
          <div className="space-y-6">
            <div className="h-36 surface-card animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 surface-card animate-pulse" />
              ))}
            </div>
          </div>
        ) : error || !data ? (
          <div className="surface-card p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#B91C1C]">
              {error || "Unable to load Provider Portal."}
            </p>
            <button
              type="button"
              onClick={fetchOverview}
              className="px-5 py-2 rounded-full bg-[#0A4DA2] text-white text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {billingNotice === "success" && (
              <div className="surface-card p-4 border-[#86EFAC] bg-[#DCFCE7] text-[#15803D] text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
                <span>
                  Payment received! Your PayMongo webhook confirmation will update your Campaign Credits or Annual Partner status automatically.
                </span>
                <button
                  type="button"
                  onClick={() => setBillingNotice(null)}
                  className="text-xs font-bold underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
            {billingNotice === "cancelled" && (
              <div className="surface-card p-4 border-[#FDE68A] bg-[#FEF3C7] text-[#92400E] text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
                <span>PayMongo checkout was cancelled. No charges were made.</span>
                <button
                  type="button"
                  onClick={() => setBillingNotice(null)}
                  className="text-xs font-bold underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Top Provider Header & Verification + Billing Banner */}
            <section className="provider-stagger surface-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5 min-w-0">
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap font-bold uppercase tracking-wider bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                    <GraduationCapIcon className="w-3.5 h-3.5 text-current" />
                    Provider Portal
                  </span>

                  {status === "VERIFIED" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap font-bold uppercase tracking-wider bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
                      <ShieldCheckIcon className="w-3.5 h-3.5 text-current" />
                      Verified Organization
                    </span>
                  ) : status === "PENDING" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap font-bold uppercase tracking-wider bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]">
                      Verification Pending Admin Review
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap font-bold uppercase tracking-wider bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                      Verification {status === "REJECTED" ? "Declined" : "Required"}
                    </span>
                  )}

                  {data.provider.providerTier === "ANNUAL" &&
                  (!data.provider.annualExpiresAt ||
                    new Date(data.provider.annualExpiresAt).getTime() > Date.now()) ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap font-bold uppercase tracking-wider bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A] text-[#92400E] border border-[#F59E0B] shadow-xs">
                      ✦ Annual Partner
                    </span>
                  ) : (data.provider.campaignCredits ?? 0) > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap font-bold uppercase tracking-wider bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7] text-[#92400E] border border-[#F59E0B] tabular-nums-strict">
                      ✦ Campaign Credits: {data.provider.campaignCredits}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap font-bold uppercase tracking-wider bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                      Verified Basic
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight truncate">
                  {data.provider.organizationName || data.provider.name}
                </h1>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#475569]">
                  <span>
                    Type:{" "}
                    <strong className="text-[#0F172A]">
                      {data.provider.organizationType || "Scholarship Organization"}
                    </strong>
                  </span>
                  {data.provider.officialWebsiteUrl && (
                    <a
                      href={data.provider.officialWebsiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#0A4DA2] hover:underline"
                    >
                      <span>{data.provider.officialWebsiteUrl}</span>
                      <ArrowUpRightIcon className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {status === "REJECTED" && (
                  <Link
                    href="/onboarding/role"
                    className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEE2E2] text-xs font-bold flex items-center"
                  >
                    Update &amp; Resubmit Verification →
                  </Link>
                )}
                {data.provider.providerTier === "ANNUAL" && (!data.provider.annualExpiresAt || new Date(data.provider.annualExpiresAt).getTime() > Date.now()) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setBillingTargetId(undefined);
                      setBillingModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 py-2.5 rounded-full bg-gradient-to-r from-[#FDE68A] via-[#FCD34D] to-[#FBBF24] hover:brightness-95 border border-[#D97706] text-[#78350F] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                  >
                    <span>✦</span>
                    <span>View Plan</span>
                  </button>
                ) : (
                  <button
                  type="button"
                  onClick={() => {
                    setBillingTargetId(undefined);
                    setBillingModalOpen(true);
                  }}
                  className="min-h-[42px] px-4 py-2.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0A4DA2] text-xs font-bold transition-colors cursor-pointer"
                >
                  Upgrade / Buy Campaign Pass
                </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setScholarshipModalOpen(true);
                  }}
                  className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                >
                  + New Scholarship
                </button>
                <Link
                  href="/provider/scholarships"
                  className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs sm:text-sm font-bold transition-colors flex items-center"
                >
                  Manage All Grants
                </Link>
              </div>
            </section>

            {/* 4-Card Engagement Stats */}
            <section
              aria-label="Provider engagement metrics"
              className="provider-stagger grid grid-cols-2 lg:grid-cols-4 gap-4"
            >
              <div className="surface-card p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Scholarship Views
                </span>
                <p className="text-3xl font-bold text-[#0A4DA2] mt-2 tabular-nums-strict">
                  {data.stats.totalViews.toLocaleString()}
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  Detail views from student feed
                </p>
              </div>

              <div className="surface-card p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Active Trackers
                </span>
                <p className="text-3xl font-bold text-[#15803D] mt-2 tabular-nums-strict">
                  {data.stats.totalTrackers.toLocaleString()}
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  Students tracking your grants
                </p>
              </div>

              <div className="surface-card p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Published / Total Grants
                </span>
                <p className="text-3xl font-bold text-[#0F172A] mt-2 tabular-nums-strict">
                  {data.stats.publishedGrants} / {data.stats.totalGrants}
                </p>
                <p className="text-xs text-[#64748B] mt-1 tabular-nums-strict">
                  {data.stats.draftGrants} draft · {data.stats.archivedGrants} archived
                </p>
              </div>

              <div className="surface-card p-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Official GC Reach
                </span>
                <p className="text-3xl font-bold text-[#D97706] mt-2 tabular-nums-strict">
                  {data.stats.officialGroupMembersCount.toLocaleString()}
                </p>
                <p className="text-xs text-[#64748B] mt-1 tabular-nums-strict">
                  Across {data.stats.officialGroupsCount} announcement circle
                  {data.stats.officialGroupsCount === 1 ? "" : "s"}
                </p>
              </div>
            </section>

            {/* 2-Column Workspace: Recent Grants + Official GCs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Recent Scholarships */}
              <section
                aria-labelledby="recent-grants-heading"
                className="provider-stagger lg:col-span-7 surface-card p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
                  <div>
                    <h2
                      id="recent-grants-heading"
                      className="text-base sm:text-lg font-bold text-[#0F172A]"
                    >
                      My Scholarships
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      {isVerified
                        ? "Published grants appear immediately in the student Predictive Feed."
                        : "Save drafts now; publishing unlocks automatically upon Admin verification."}
                    </p>
                  </div>
                  <Link
                    href="/provider/scholarships"
                    className="text-xs font-bold text-[#0A4DA2] hover:underline shrink-0"
                  >
                    View all →
                  </Link>
                </div>

                {data.scholarships.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-sm text-[#64748B]">
                      You have not created any scholarship programs yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(null);
                        setScholarshipModalOpen(true);
                      }}
                      className="px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold cursor-pointer"
                    >
                      Create Your First Scholarship
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.scholarships.slice(0, 5).map((item) => {
                      const isDirect = item.applicationMode === "DIRECT_IN_APP";
                      const appCount = item._count?.applications ?? 0;

                      return (
                        <article
                          key={item.id}
                          className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-bold text-[#0F172A] truncate">
                                {item.title}
                              </h3>
                              {item.isArchived ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]">
                                  Archived
                                </span>
                              ) : item.status === "PUBLISHED" ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                                  Published
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]">
                                  Draft
                                </span>
                              )}
                              {isDirect && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]">
                                  Direct Apply
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B] tabular-nums-strict">
                              <span>{item.viewsCount} views</span>
                              <span>{item._count?.trackers ?? 0} trackers</span>
                              {(isDirect || appCount > 0) && (
                                <span className="font-semibold text-[#0A4DA2]">
                                  {appCount} applicant{appCount === 1 ? "" : "s"}
                                </span>
                              )}
                              <span>
                                Deadline:{" "}
                                {item.deadlineDate
                                  ? new Date(item.deadlineDate).toLocaleDateString()
                                  : "Rolling"}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                            {(isDirect || appCount > 0) && (
                              <Link
                                href={`/provider/scholarships/${item.id}/applications`}
                                className="px-3.5 py-1.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold"
                              >
                                Review Applicants ({appCount})
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setScholarshipModalOpen(true);
                              }}
                              className="px-3.5 py-1.5 rounded-full border border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-xs font-semibold text-[#0F172A] cursor-pointer"
                            >
                              Edit
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Right: Official Announcement GCs */}
              <section
                aria-labelledby="official-gcs-heading"
                className="provider-stagger lg:col-span-5 surface-card p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
                  <div>
                    <h2
                      id="official-gcs-heading"
                      className="text-base sm:text-lg font-bold text-[#0F172A]"
                    >
                      Official Announcement GCs
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Broadcast pinned bulletins &amp; moderate scholar channels.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setGcError("");
                      setGcModalOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    + New GC
                  </button>
                </div>

                {data.officialGroups.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <UsersGroupIcon className="w-8 h-8 text-[#64748B] mx-auto" />
                    <p className="text-xs text-[#64748B] max-w-xs mx-auto">
                      Launch an Official Announcement GC to keep applicants updated on exam dates,
                      disbursements, and pinned requirements.
                    </p>
                    <button
                      type="button"
                      onClick={() => setGcModalOpen(true)}
                      className="px-4 py-2 rounded-full border border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-xs font-bold text-[#0F172A] cursor-pointer"
                    >
                      Create Announcement GC
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.officialGroups.map((gc) => (
                      <article
                        key={gc.id}
                        className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="text-sm font-bold text-[#0F172A] truncate">
                                {gc.name}
                              </h3>
                              {gc.isOfficialProvider && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                                  Official
                                </span>
                              )}
                              {gc.isPrivate ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]">
                                  Private · Accepted Only
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                                  Public
                                </span>
                              )}
                              {gc.announcementOnly && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#FEF3C7] text-[#854D0E] border border-[#FDE047]">
                                  Announce-Only
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums-strict">
                              {gc.memberCount} members · {gc.messageCount} messages
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyInvite(gc.inviteCode)}
                            className="px-3 py-1.5 rounded-full border border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-[11px] font-semibold text-[#334155] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedCode === gc.inviteCode ? (
                              <>
                                <CheckIcon className="w-3.5 h-3.5 text-[#15803D]" />
                                <span>Copied!</span>
                              </>
                            ) : (
                              <>
                                <LinkIcon className="w-3.5 h-3.5 text-[#0A4DA2]" />
                                <span>Copy Invite</span>
                              </>
                            )}
                          </button>
                          <Link
                            href={`/groups/${gc.id}`}
                            className="px-3.5 py-1.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-[11px] font-bold"
                          >
                            Open Room →
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit Scholarship Modal */}
      <ProviderScholarshipModal
        open={scholarshipModalOpen}
        isVerified={isVerified}
        providerTier={data?.provider.providerTier}
        annualExpiresAt={data?.provider.annualExpiresAt}
        campaignCredits={data?.provider.campaignCredits ?? 0}
        officialGroups={data?.officialGroups ?? []}
        initialItem={editingItem}
        onClose={() => {
          setScholarshipModalOpen(false);
          setEditingItem(null);
        }}
        onSaved={fetchOverview}
        onOpenBilling={(targetId) => {
          setBillingTargetId(targetId);
          setBillingModalOpen(true);
        }}
      />

      {/* PayMongo Provider Billing Modal */}
      <ProviderBillingModal
        open={billingModalOpen}
        isVerified={isVerified}
        providerTier={data?.provider.providerTier ?? "FREE"}
        campaignCredits={data?.provider.campaignCredits ?? 0}
        targetScholarshipId={billingTargetId}
        onClose={() => setBillingModalOpen(false)}
      />

      {/* Native <dialog> for Creating Official GC */}
      <dialog
        ref={gcDialogRef}
        aria-labelledby={gcDialogTitleId}
        onClose={() => setGcModalOpen(false)}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-[#E2E8F0] bg-white p-6 text-[#0F172A] shadow-xl"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <h1 id={gcDialogTitleId} className="text-base font-bold text-[#0F172A]">
              Create Official Announcement GC
            </h1>
            <button
              type="button"
              onClick={() => setGcModalOpen(false)}
              aria-label="Close modal"
              className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center font-bold cursor-pointer"
            >
              ×
            </button>
          </div>

          {gcError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]"
            >
              {gcError}
            </div>
          )}

          <form onSubmit={handleCreateOfficialGc} className="space-y-3.5">
            <div>
              <label htmlFor="prov-gc-name" className="block text-xs font-bold text-[#0F172A] mb-1">
                Channel Name <span className="text-[#E8453C]">*</span>
              </label>
              <input
                id="prov-gc-name"
                type="text"
                required
                maxLength={80}
                autoFocus
                value={gcName}
                onChange={(e) => setGcName(e.target.value)}
                placeholder="e.g. Official CHED CMSP Applicants 2026"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0A4DA2]"
              />
            </div>

            <div>
              <label htmlFor="prov-gc-desc" className="block text-xs font-bold text-[#0F172A] mb-1">
                Description
              </label>
              <textarea
                id="prov-gc-desc"
                maxLength={250}
                rows={2}
                value={gcDesc}
                onChange={(e) => setGcDesc(e.target.value)}
                placeholder="Official announcements, schedules, and applicant updates."
                className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0A4DA2] resize-none"
              />
            </div>

            <div>
              <label htmlFor="prov-gc-cat" className="block text-xs font-bold text-[#0F172A] mb-1">
                Category
              </label>
              <select
                id="prov-gc-cat"
                value={gcCategory}
                onChange={(e) => setGcCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm focus:outline-none focus:border-[#0A4DA2]"
              >
                <option value="General">General</option>
                <option value="CHED">CHED</option>
                <option value="DOST">DOST</option>
                <option value="Local Gov">Local Gov</option>
                <option value="University">University</option>
              </select>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-bold text-[#0F172A]">
                Who Can Join (Visibility)
              </span>
              <div className="grid grid-cols-1 gap-2">
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                    !gcIsPrivate
                      ? "bg-[#EFF6FF] border-[#0A4DA2]"
                      : "bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1]"
                  }`}
                >
                  <input
                    type="radio"
                    name="gcVisibility"
                    checked={!gcIsPrivate}
                    onChange={() => setGcIsPrivate(false)}
                    className="w-4 h-4 mt-0.5 accent-[#0A4DA2] cursor-pointer"
                  />
                  <span className="text-xs text-[#334155]">
                    <strong className="block text-[#0F172A]">Public (Open to All Students)</strong>
                    Listed in Discover GCs so students still gathering requirements can join and ask questions.
                  </span>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                    gcIsPrivate
                      ? "bg-[#EFF6FF] border-[#0A4DA2]"
                      : "bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1]"
                  }`}
                >
                  <input
                    type="radio"
                    name="gcVisibility"
                    checked={gcIsPrivate}
                    onChange={() => setGcIsPrivate(true)}
                    className="w-4 h-4 mt-0.5 accent-[#0A4DA2] cursor-pointer"
                  />
                  <span className="text-xs text-[#334155]">
                    <strong className="block text-[#0F172A]">Private (Accepted Scholars Only)</strong>
                    Hidden from public discovery. Students are enrolled automatically only after you accept their application.
                  </span>
                </label>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
              <input
                type="checkbox"
                checked={gcAnnounceOnly}
                onChange={(e) => setGcAnnounceOnly(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#0A4DA2] cursor-pointer"
              />
              <span className="text-xs text-[#334155]">
                <strong className="block text-[#0F172A]">Announcement-Only Mode</strong>
                Only your provider account can post; scholars can read and track pinned updates.
              </span>
            </label>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGcModalOpen(false)}
                className="px-4 py-2 rounded-full border border-[#CBD5E1] text-xs font-semibold text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={gcCreating}
                className="px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {gcCreating ? "Creating..." : "Create Official GC"}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
