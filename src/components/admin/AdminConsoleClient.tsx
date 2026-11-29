"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { InteractiveDotMatrix } from "@/components/motion/InteractiveDotMatrix";
import {
  ArrowUpRightIcon,
  BackpackIcon,
  ChalkboardIcon,
  CheckIcon,
  ForumIcon,
  LinkIcon,
  SearchIcon,
  ShieldCheckIcon,
  StudentIcon,
  UsersGroupIcon,
} from "@/components/OutlineIcons";

gsap.registerPlugin(useGSAP);

type AdminTab = "overview" | "queue" | "moderation";
type ModerationFilter = "PENDING_PROVIDERS" | "ALL_USERS" | "PROVIDERS" | "GROUPS";
type QueueFilter = "DRAFT" | "PUBLISHED" | "ALL" | "ARCHIVED";

interface AdminMetrics {
  totalUsers: number;
  totalStudents: number;
  totalProviders: number;
  verifiedProviders: number;
  pendingProviders: number;
  totalAdmins: number;
  activeScholarships: number;
  draftScholarships: number;
  trackedApplications: number;
  completedApplications: number;
  totalForumPosts: number;
  resolvedForumPosts: number;
  totalComments: number;
  totalGroups: number;
  officialProviderGroups: number;
  totalScholarshipViews: number;
}

interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "ACTIVE" | "INACTIVE" | "BANNED";
  hasSelectedRole: boolean;
  organizationName: string | null;
  organizationType: string | null;
  officialWebsiteUrl: string | null;
  verificationProofUrl: string | null;
  verificationStatus: "NONE" | "PENDING" | "VERIFIED" | "REJECTED";
  providerTier?: string;
  annualExpiresAt?: string | null;
  campaignCredits?: number;
  createdAt: string;
  studentProfile: {
    university: string | null;
    program: string | null;
    gwa: number | null;
    city: string | null;
  } | null;
  _count: {
    trackers: number;
    forumPosts: number;
    comments: number;
    providerScholarships: number;
    createdGroups: number;
  };
}

interface AdminScholarshipItem {
  id: string;
  title: string;
  provider: string;
  description: string;
  awardAmount: string | null;
  deadlineDate: string | null;
  applicationLink: string;
  status: "DRAFT" | "PUBLISHED";
  sourceUrl: string | null;
  aiConfidenceScore: number | null;
  viewsCount: number;
  isArchived: boolean;
  createdAt: string;
  criteria: {
    minGwa: number | null;
    targetUniversity: string | null;
    targetProgram: string | null;
    targetCity: string | null;
    maxIncomeBracket: string | null;
  } | null;
}

interface AdminGroupItem {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string;
  category: string;
  announcementOnly: boolean;
  isOfficialProvider: boolean;
  createdAt: string;
  memberCount: number;
  messageCount: number;
  creator: {
    id: string;
    name: string;
    email: string;
    role: string;
    organizationName: string | null;
    verificationStatus: string;
  };
}

function getConfidenceBarColor(score: number): string {
  if (score >= 80) return "bg-[#15803D]";
  if (score >= 60) return "bg-[#D97706]";
  return "bg-[#E8453C]";
}

export function AdminConsoleClient({ currentAdminId }: { currentAdminId: string }) {
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [scholarships, setScholarships] = useState<AdminScholarshipItem[]>([]);
  const [groups, setGroups] = useState<AdminGroupItem[]>([]);

  // Tab 2 state
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("DRAFT");
  const [queueSearch, setQueueSearch] = useState("");
  const [ingestUrl, setIngestUrl] = useState("");
  const [ingesting, setIngesting] = useState(false);
  const [confirmDeleteScholarshipId, setConfirmDeleteScholarshipId] = useState<string | null>(null);

  // Tab 3 state
  const [modFilter, setModFilter] = useState<ModerationFilter>("PENDING_PROVIDERS");
  const [modSearch, setModSearch] = useState("");
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const tabPanelRef = useRef<HTMLDivElement | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [mRes, uRes, sRes, gRes] = await Promise.all([
        fetch("/api/admin/metrics", { cache: "no-store" }),
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/scholarships", { cache: "no-store" }),
        fetch("/api/admin/groups", { cache: "no-store" }),
      ]);

      if (!mRes.ok || !uRes.ok || !sRes.ok || !gRes.ok) {
        const failed = [
          !mRes.ok && `metrics (${mRes.status})`,
          !uRes.ok && `users (${uRes.status})`,
          !sRes.ok && `scholarships (${sRes.status})`,
          !gRes.ok && `groups (${gRes.status})`,
        ].filter(Boolean).join(", ");
        throw new Error(`Failed to load administrator console data: ${failed}`);
      }

      const [mJson, uJson, sJson, gJson] = await Promise.all([
        mRes.json(),
        uRes.json(),
        sRes.json(),
        gRes.json(),
      ]);

      setMetrics(mJson.metrics ?? null);
      setUsers(uJson.users ?? []);
      setScholarships(sJson.scholarships ?? []);
      setGroups(gJson.groups ?? []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useGSAP(
    () => {
      if (!tabPanelRef.current || loading) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          tabPanelRef.current,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.3,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      });
      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [activeTab, loading] }
  );

  // ── Actions ───────────────────────────────────────────────────────────────

  const handleIngestUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingestUrl.trim()) return;
    setIngesting(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: ingestUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ingestion failed.");
      setIngestUrl("");
      setQueueFilter("DRAFT");
      setNotice("Scholarship extracted and queued for review.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI ingestion failed.");
    } finally {
      setIngesting(false);
    }
  };

  const handleScholarshipStatus = async (id: string, status: "PUBLISHED" | "DRAFT") => {
    setBusyKey(`sch-${id}`);
    setError("");
    try {
      const res = await fetch(`/api/scholarships/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update scholarship status.");
      setNotice(status === "PUBLISHED" ? "Scholarship approved and published live." : "Moved back to draft queue.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteScholarship = async (id: string) => {
    setBusyKey(`sch-del-${id}`);
    setError("");
    try {
      const res = await fetch(`/api/scholarships/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete scholarship.");
      setConfirmDeleteScholarshipId(null);
      setNotice("Scholarship deleted.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateUser = async (
    userId: string,
    patch: {
      status?: "ACTIVE" | "INACTIVE" | "BANNED";
      verificationStatus?: "VERIFIED" | "REJECTED" | "PENDING";
      grantCampaignCredit?: boolean;
      toggleAnnualPartner?: boolean;
    }
  ) => {
    setBusyKey(`usr-${userId}`);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update user.");
      if (patch.grantCampaignCredit) {
        setNotice("Granted +1 Campaign Credit to provider account.");
      } else if (patch.toggleAnnualPartner) {
        setNotice(
          data.user?.providerTier === "ANNUAL"
            ? "Activated Annual Partner status (365 days)."
            : "Reverted provider account to Basic tier."
        );
      } else if (patch.verificationStatus === "VERIFIED") {
        setNotice("Provider approved! Direct live publishing and Official GC badges enabled.");
      } else if (patch.verificationStatus === "REJECTED") {
        setNotice("Provider verification declined. They can resubmit updated proof.");
      } else if (patch.status) {
        setNotice(`Account status set to ${patch.status}.`);
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update account.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleGroupFlag = async (
    groupId: string,
    patch: { announcementOnly?: boolean; isOfficialProvider?: boolean }
  ) => {
    setBusyKey(`grp-${groupId}`);
    setError("");
    try {
      const res = await fetch("/api/admin/groups", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupId, ...patch }),
      });
      if (!res.ok) throw new Error("Failed to update Announcement GC.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Group update failed.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    setBusyKey(`grp-del-${groupId}`);
    setError("");
    try {
      const res = await fetch(`/api/admin/groups?groupId=${encodeURIComponent(groupId)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove Announcement GC.");
      setConfirmDeleteGroupId(null);
      setNotice("Announcement GC deleted.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete GC.");
    } finally {
      setBusyKey(null);
    }
  };

  // Derived lists
  const pendingProvidersList = users.filter(
    (u) => u.role === "PROVIDER" && u.verificationStatus === "PENDING"
  );

  const filteredScholarships = scholarships.filter((s) => {
    if (queueFilter === "DRAFT" && (s.status !== "DRAFT" || s.isArchived)) return false;
    if (queueFilter === "PUBLISHED" && (s.status !== "PUBLISHED" || s.isArchived)) return false;
    if (queueFilter === "ARCHIVED" && !s.isArchived) return false;
    if (queueSearch.trim()) {
      const q = queueSearch.toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        s.provider.toLowerCase().includes(q) ||
        (s.sourceUrl ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredUsers = users.filter((u) => {
    if (modFilter === "PENDING_PROVIDERS" && !(u.role === "PROVIDER" && u.verificationStatus === "PENDING")) {
      return false;
    }
    if (modFilter === "PROVIDERS" && u.role !== "PROVIDER") {
      return false;
    }
    if (modSearch.trim()) {
      const q = modSearch.toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.organizationName ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredGroups = groups.filter((g) => {
    if (!modSearch.trim()) return true;
    const q = modSearch.toLowerCase();
    return (
      g.name.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q) ||
      g.creator.name.toLowerCase().includes(q) ||
      (g.creator.organizationName ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div ref={containerRef} className="relative overflow-hidden flex-1 bg-[#F4F8FF]">
      <InteractiveDotMatrix />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Top Admin Header + 3-Tab Navigation */}
        <header className="surface-card p-6 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-[11px] font-bold uppercase tracking-wider mb-2.5">
                <ShieldCheckIcon className="w-3.5 h-3.5 text-current" />
                Iskolarium Command Console
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                Platform Administration
              </h1>
              <p className="text-xs sm:text-sm text-[#475569] mt-1">
                Oversee platform telemetry, AI scholarship ingestion triage, provider verifications, and Scholar Circles.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/admin/scholarships"
                className="min-h-[40px] px-4 py-2 rounded-full border border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-xs font-bold text-[#0F172A] flex items-center gap-1.5"
              >
                <BackpackIcon className="w-4 h-4 text-[#0A4DA2]" />
                <span>Full Criteria &amp; Flyer Editor</span>
              </Link>
              <Link
                href="/groups"
                className="min-h-[40px] px-4 py-2 rounded-full border border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-xs font-bold text-[#0F172A] flex items-center gap-1.5"
              >
                <UsersGroupIcon className="w-4 h-4 text-[#0A4DA2]" />
                <span>Browse All GCs</span>
              </Link>
            </div>
          </div>

          {/* 3-Tab Switcher */}
          <div
            role="tablist"
            aria-label="Admin console sections"
            className="flex flex-wrap gap-2 pt-3 border-t border-[#E2E8F0]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "overview"}
              onClick={() => setActiveTab("overview")}
              className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                activeTab === "overview"
                  ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                  : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
            >
              1. Overview
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "queue"}
              onClick={() => setActiveTab("queue")}
              className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold border transition-colors cursor-pointer inline-flex items-center gap-2 tabular-nums-strict ${
                activeTab === "queue"
                  ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                  : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
            >
              <span>2. AI Ingestion Queue</span>
              {metrics && metrics.draftScholarships > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    activeTab === "queue"
                      ? "bg-white text-[#0A4DA2]"
                      : "bg-[#FEF3C7] text-[#854D0E] border border-[#FDE047]"
                  }`}
                >
                  {metrics.draftScholarships}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "moderation"}
              onClick={() => setActiveTab("moderation")}
              className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold border transition-colors cursor-pointer inline-flex items-center gap-2 tabular-nums-strict ${
                activeTab === "moderation"
                  ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                  : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
            >
              <span>3. Users, Providers &amp; GC Moderation</span>
              {pendingProvidersList.length > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    activeTab === "moderation"
                      ? "bg-white text-[#0A4DA2]"
                      : "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]"
                  }`}
                >
                  {pendingProvidersList.length} pending
                </span>
              )}
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="surface-card p-4 border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs sm:text-sm font-semibold"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="surface-card p-4 border-[#86EFAC] bg-[#DCFCE7] text-[#15803D] text-xs sm:text-sm font-semibold flex items-center justify-between gap-3"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice("")}
              className="text-xs font-bold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="surface-card h-32 animate-pulse" />
            ))}
          </div>
        ) : (
          <div ref={tabPanelRef}>
            {/* ── TAB 1: OVERVIEW ─────────────────────────────────────────── */}
            {activeTab === "overview" && metrics && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  <div className="surface-card p-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                        Total Accounts
                      </span>
                      <StudentIcon className="w-5 h-5 text-[#0A4DA2]" />
                    </div>
                    <p className="text-3xl font-bold text-[#0F172A] mt-2 tabular-nums-strict">
                      {metrics.totalUsers.toLocaleString()}
                    </p>
                    <p className="text-xs text-[#475569] mt-1 tabular-nums-strict">
                      {metrics.totalStudents} Scholars · {metrics.totalProviders} Providers ·{" "}
                      {metrics.totalAdmins} Admins
                    </p>
                  </div>

                  <div className="surface-card p-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                        Scholarship Feed
                      </span>
                      <BackpackIcon className="w-5 h-5 text-[#15803D]" />
                    </div>
                    <p className="text-3xl font-bold text-[#15803D] mt-2 tabular-nums-strict">
                      {metrics.activeScholarships.toLocaleString()} Live
                    </p>
                    <p className="text-xs text-[#475569] mt-1 tabular-nums-strict">
                      {metrics.draftScholarships} awaiting AI triage ·{" "}
                      {metrics.totalScholarshipViews.toLocaleString()} total views
                    </p>
                  </div>

                  <div className="surface-card p-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                        Provider Verifications
                      </span>
                      <ShieldCheckIcon className="w-5 h-5 text-[#D97706]" />
                    </div>
                    <p className="text-3xl font-bold text-[#D97706] mt-2 tabular-nums-strict">
                      {metrics.pendingProviders} Pending
                    </p>
                    <p className="text-xs text-[#475569] mt-1 tabular-nums-strict">
                      {metrics.verifiedProviders} verified organizations active
                    </p>
                  </div>

                  <div className="surface-card p-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                        Tracked Applications
                      </span>
                      <ChalkboardIcon className="w-5 h-5 text-[#0284C7]" />
                    </div>
                    <p className="text-3xl font-bold text-[#0F172A] mt-2 tabular-nums-strict">
                      {metrics.trackedApplications.toLocaleString()}
                    </p>
                    <p className="text-xs text-[#475569] mt-1 tabular-nums-strict">
                      {metrics.completedApplications.toLocaleString()} checklists completed
                    </p>
                  </div>

                  <div className="surface-card p-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                        Announcement GCs
                      </span>
                      <UsersGroupIcon className="w-5 h-5 text-[#0A4DA2]" />
                    </div>
                    <p className="text-3xl font-bold text-[#0A4DA2] mt-2 tabular-nums-strict">
                      {metrics.totalGroups.toLocaleString()}
                    </p>
                    <p className="text-xs text-[#475569] mt-1 tabular-nums-strict">
                      {metrics.officialProviderGroups} official provider circles
                    </p>
                  </div>

                  <div className="surface-card p-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                        Community Q&amp;A Forum
                      </span>
                      <ForumIcon className="w-5 h-5 text-[#E8453C]" />
                    </div>
                    <p className="text-3xl font-bold text-[#0F172A] mt-2 tabular-nums-strict">
                      {metrics.totalForumPosts.toLocaleString()} Posts
                    </p>
                    <p className="text-xs text-[#475569] mt-1 tabular-nums-strict">
                      {metrics.resolvedForumPosts} resolved · {metrics.totalComments} replies
                    </p>
                  </div>
                </div>

                {/* Pending Provider Verifications Spotlight */}
                <section className="surface-card p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
                        Pending Provider Verification Requests
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Verify legitimacy before unlocking direct live publishing on the student feed.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setModFilter("PENDING_PROVIDERS");
                        setActiveTab("moderation");
                      }}
                      className="text-xs font-bold text-[#0A4DA2] hover:underline cursor-pointer"
                    >
                      Open Moderation Tab →
                    </button>
                  </div>

                  {pendingProvidersList.length === 0 ? (
                    <div className="py-6 text-center text-xs sm:text-sm text-[#64748B]">
                      All provider verification requests have been processed.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {pendingProvidersList.slice(0, 4).map((prov) => (
                        <div
                          key={prov.id}
                          className="p-4 rounded-xl border border-[#FDE047] bg-[#FEF9C3]/50 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-[#0F172A]">
                                {prov.organizationName || prov.name}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white border border-[#E2E8F0] text-[#475569]">
                                {prov.organizationType || "Organization"}
                              </span>
                            </div>
                            <p className="text-xs text-[#475569]">
                              Contact: {prov.name} ({prov.email})
                            </p>
                            <div className="flex flex-wrap gap-3 text-xs pt-0.5">
                              {prov.officialWebsiteUrl && (
                                <a
                                  href={prov.officialWebsiteUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-[#0A4DA2] hover:underline"
                                >
                                  Website <ArrowUpRightIcon className="w-3 h-3" />
                                </a>
                              )}
                              {prov.verificationProofUrl && (
                                <a
                                  href={prov.verificationProofUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-[#15803D] hover:underline"
                                >
                                  Accreditation Proof <ArrowUpRightIcon className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyKey === `usr-${prov.id}`}
                              onClick={() =>
                                handleUpdateUser(prov.id, { verificationStatus: "VERIFIED" })
                              }
                              className="px-4 py-2 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <CheckIcon className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `usr-${prov.id}`}
                              onClick={() =>
                                handleUpdateUser(prov.id, { verificationStatus: "REJECTED" })
                              }
                              className="px-4 py-2 rounded-full bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-bold cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ── TAB 2: AI INGESTION QUEUE ───────────────────────────────── */}
            {activeTab === "queue" && (
              <div className="space-y-6">
                {/* Quick URL AI Ingest Bar */}
                <section className="surface-card p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">
                        AI URL Ingestion Pipeline
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Paste a scholarship announcement URL to extract GWA, income, and deadline fields via Gemini. For flyer uploads or manual field editing, open the{" "}
                        <Link href="/admin/scholarships" className="text-[#0A4DA2] font-semibold hover:underline">
                          Full Criteria &amp; Flyer Editor
                        </Link>
                        .
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleIngestUrl} className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <LinkIcon className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="url"
                        required
                        value={ingestUrl}
                        onChange={(e) => setIngestUrl(e.target.value)}
                        placeholder="https://ched.gov.ph/scholarship-announcement..."
                        aria-label="Scholarship announcement URL to ingest"
                        className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white text-sm focus:outline-none focus:border-[#0A4DA2]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={ingesting}
                      className="min-h-[42px] px-6 py-2 rounded-full bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0"
                    >
                      {ingesting ? "Extracting with AI..." : "Extract & Queue Draft"}
                    </button>
                  </form>
                </section>

                {/* Queue Filter Bar */}
                <div className="surface-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter queue status">
                    {(["DRAFT", "PUBLISHED", "ALL", "ARCHIVED"] as QueueFilter[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        role="tab"
                        aria-selected={queueFilter === f}
                        onClick={() => setQueueFilter(f)}
                        className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                          queueFilter === f
                            ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                            : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]"
                        }`}
                      >
                        {f === "DRAFT"
                          ? "Pending Draft Queue"
                          : f === "PUBLISHED"
                            ? "Published Live"
                            : f === "ARCHIVED"
                              ? "Archived"
                              : "All Grants"}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-72">
                    <SearchIcon className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      aria-label="Search ingestion queue"
                      value={queueSearch}
                      onChange={(e) => setQueueSearch(e.target.value)}
                      placeholder="Filter by title or provider..."
                      className="w-full min-h-[38px] pl-9 pr-4 py-1.5 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0A4DA2]"
                    />
                  </div>
                </div>

                {/* Queue Cards */}
                {filteredScholarships.length === 0 ? (
                  <div className="surface-card p-10 text-center text-sm text-[#64748B]">
                    No scholarships match this queue filter.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredScholarships.map((s) => (
                      <article
                        key={s.id}
                        className="surface-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-2 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                              {s.provider}
                            </span>
                            {s.isArchived ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]">
                                Archived
                              </span>
                            ) : s.status === "PUBLISHED" ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                                Published
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]">
                                Draft Review
                              </span>
                            )}

                            {s.aiConfidenceScore != null && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F8FAFC] border border-[#E2E8F0] tabular-nums-strict">
                                <span
                                  className={`w-2 h-2 rounded-full ${getConfidenceBarColor(s.aiConfidenceScore)}`}
                                />
                                AI Confidence: {s.aiConfidenceScore}%
                              </span>
                            )}
                          </div>

                          <h3 className="text-base font-bold text-[#0F172A]">{s.title}</h3>
                          <p className="text-xs text-[#475569] line-clamp-2">{s.description}</p>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B] tabular-nums-strict">
                            <span>Min GWA: {s.criteria?.minGwa?.toFixed(2) ?? "Open"}</span>
                            <span>Income: {s.criteria?.maxIncomeBracket ?? "Any"}</span>
                            <span>Residency: {s.criteria?.targetCity ?? "Nationwide"}</span>
                            <span>
                              Deadline:{" "}
                              {s.deadlineDate
                                ? new Date(s.deadlineDate).toLocaleDateString()
                                : "Rolling"}
                            </span>
                            {s.sourceUrl && (
                              <a
                                href={s.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-[#0A4DA2] hover:underline"
                              >
                                Source <ArrowUpRightIcon className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {s.status === "DRAFT" ? (
                            <button
                              type="button"
                              disabled={busyKey === `sch-${s.id}`}
                              onClick={() => handleScholarshipStatus(s.id, "PUBLISHED")}
                              className="px-4 py-2 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <CheckIcon className="w-3.5 h-3.5" />
                              Approve &amp; Publish
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyKey === `sch-${s.id}`}
                              onClick={() => handleScholarshipStatus(s.id, "DRAFT")}
                              className="px-4 py-2 rounded-full bg-[#FEF9C3] hover:bg-[#FEF08A] border border-[#FDE047] text-[#854D0E] text-xs font-bold cursor-pointer"
                            >
                              Move to Draft
                            </button>
                          )}

                          {confirmDeleteScholarshipId === s.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyKey === `sch-del-${s.id}`}
                                onClick={() => handleDeleteScholarship(s.id)}
                                className="px-3.5 py-2 rounded-full bg-[#E8453C] text-white text-xs font-bold cursor-pointer"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteScholarshipId(null)}
                                className="px-3 py-2 rounded-full border border-[#CBD5E1] text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteScholarshipId(s.id)}
                              className="px-3.5 py-2 rounded-full border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 3: USERS, PROVIDERS & GC MODERATION ─────────────────── */}
            {activeTab === "moderation" && (
              <div className="space-y-6">
                {/* Filter Toolbar */}
                <div className="surface-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Moderation view">
                    {(
                      [
                        { id: "PENDING_PROVIDERS", label: `Pending Providers (${pendingProvidersList.length})` },
                        { id: "PROVIDERS", label: `All Providers (${users.filter((u) => u.role === "PROVIDER").length})` },
                        { id: "ALL_USERS", label: `All Accounts (${users.length})` },
                        { id: "GROUPS", label: `Announcement GCs (${groups.length})` },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={modFilter === item.id}
                        onClick={() => setModFilter(item.id)}
                        className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer tabular-nums-strict ${
                          modFilter === item.id
                            ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                            : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-72">
                    <SearchIcon className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      aria-label="Search moderation directory"
                      value={modSearch}
                      onChange={(e) => setModSearch(e.target.value)}
                      placeholder={
                        modFilter === "GROUPS"
                          ? "Search GC name or creator..."
                          : "Search name, email, or org..."
                      }
                      className="w-full min-h-[38px] pl-9 pr-4 py-1.5 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0A4DA2]"
                    />
                  </div>
                </div>

                {/* Groups Moderation View */}
                {modFilter === "GROUPS" ? (
                  filteredGroups.length === 0 ? (
                    <div className="surface-card p-10 text-center text-sm text-[#64748B]">
                      No Announcement GCs found.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredGroups.map((g) => (
                        <article
                          key={g.id}
                          className="surface-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-[#0F172A]">{g.name}</h3>
                              {g.isOfficialProvider && (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                                  Official Provider
                                </span>
                              )}
                              {g.announcementOnly && (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#FEF3C7] text-[#854D0E] border border-[#FDE047]">
                                  Announce-Only
                                </span>
                              )}
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                                {g.category}
                              </span>
                            </div>
                            {g.description && (
                              <p className="text-xs text-[#475569]">{g.description}</p>
                            )}
                            <p className="text-xs text-[#64748B] tabular-nums-strict">
                              Creator: <strong className="text-[#0F172A]">{g.creator.organizationName || g.creator.name}</strong> ({g.creator.email}) ·{" "}
                              {g.memberCount} members · {g.messageCount} messages
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyKey === `grp-${g.id}`}
                              onClick={() =>
                                handleToggleGroupFlag(g.id, {
                                  isOfficialProvider: !g.isOfficialProvider,
                                })
                              }
                              className="px-3.5 py-1.5 rounded-full border border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-xs font-semibold text-[#0F172A] cursor-pointer"
                            >
                              {g.isOfficialProvider ? "Remove Official" : "Mark Official"}
                            </button>

                            <button
                              type="button"
                              disabled={busyKey === `grp-${g.id}`}
                              onClick={() =>
                                handleToggleGroupFlag(g.id, {
                                  announcementOnly: !g.announcementOnly,
                                })
                              }
                              className="px-3.5 py-1.5 rounded-full border border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-xs font-semibold text-[#0F172A] cursor-pointer"
                            >
                              {g.announcementOnly ? "Allow Member Chat" : "Set Announce-Only"}
                            </button>

                            <Link
                              href={`/groups/${g.id}`}
                              className="px-3.5 py-1.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold"
                            >
                              Inspect Room
                            </Link>

                            {confirmDeleteGroupId === g.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyKey === `grp-del-${g.id}`}
                                  onClick={() => handleDeleteGroup(g.id)}
                                  className="px-3.5 py-1.5 rounded-full bg-[#E8453C] text-white text-xs font-bold cursor-pointer"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteGroupId(null)}
                                  className="px-3 py-1.5 rounded-full border border-[#CBD5E1] text-xs font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteGroupId(g.id)}
                                className="px-3.5 py-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold cursor-pointer"
                              >
                                Delete GC
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )
                ) : filteredUsers.length === 0 ? (
                  <div className="surface-card p-10 text-center text-sm text-[#64748B]">
                    No accounts match the selected moderation filter.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredUsers.map((u) => {
                      const isSelf = u.id === currentAdminId;
                      return (
                        <article
                          key={u.id}
                          className="surface-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm sm:text-base font-bold text-[#0F172A]">
                                {u.organizationName ? `${u.organizationName} (${u.name})` : u.name}
                              </h3>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                  u.role === "ADMIN"
                                    ? "bg-[#EFF6FF] text-[#0A4DA2] border-[#BFDBFE]"
                                    : u.role === "PROVIDER"
                                      ? "bg-[#FEF3C7] text-[#854D0E] border-[#FDE047]"
                                      : "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
                                }`}
                              >
                                {u.role}
                              </span>

                              {u.role === "PROVIDER" && (
                                <>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                      u.verificationStatus === "VERIFIED"
                                        ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                                        : u.verificationStatus === "PENDING"
                                          ? "bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]"
                                          : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                                    }`}
                                  >
                                    {u.verificationStatus}
                                  </span>
                                  {u.providerTier === "ANNUAL" ? (
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]">
                                      Annual Partner
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border bg-[#EFF6FF] text-[#0A4DA2] border-[#BFDBFE] tabular-nums-strict">
                                      Credits: {u.campaignCredits ?? 0}
                                    </span>
                                  )}
                                </>
                              )}

                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                  u.status === "ACTIVE"
                                    ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                                    : u.status === "BANNED"
                                      ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                                      : "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]"
                                }`}
                              >
                                {u.status}
                              </span>
                            </div>

                            <p className="text-xs text-[#475569]">{u.email}</p>

                            {u.role === "PROVIDER" && (
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] tabular-nums-strict">
                                <span>Type: {u.organizationType || "Unspecified"}</span>
                                <span>{u._count.providerScholarships} grants</span>
                                <span>{u._count.createdGroups} GCs</span>
                                {u.officialWebsiteUrl && (
                                  <a
                                    href={u.officialWebsiteUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-[#0A4DA2] hover:underline"
                                  >
                                    Official Website <ArrowUpRightIcon className="w-3 h-3" />
                                  </a>
                                )}
                                {u.verificationProofUrl && (
                                  <a
                                    href={u.verificationProofUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-[#15803D] hover:underline"
                                  >
                                    Proof URL <ArrowUpRightIcon className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            )}

                            {u.role === "STUDENT" && (
                              <p className="text-xs text-[#64748B] tabular-nums-strict">
                                {u.studentProfile?.university || "No university set"} ·{" "}
                                {u._count.trackers} trackers · {u._count.forumPosts} forum posts
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {u.role === "PROVIDER" && (
                              <>
                                {u.verificationStatus !== "VERIFIED" && (
                                  <button
                                    type="button"
                                    disabled={busyKey === `usr-${u.id}`}
                                    onClick={() =>
                                      handleUpdateUser(u.id, { verificationStatus: "VERIFIED" })
                                    }
                                    className="px-3.5 py-1.5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <CheckIcon className="w-3.5 h-3.5" />
                                    Verify Provider
                                  </button>
                                )}
                                {u.verificationStatus !== "REJECTED" && (
                                  <button
                                    type="button"
                                    disabled={busyKey === `usr-${u.id}`}
                                    onClick={() =>
                                      handleUpdateUser(u.id, { verificationStatus: "REJECTED" })
                                    }
                                    className="px-3.5 py-1.5 rounded-full border border-[#FDE047] bg-[#FEF9C3] hover:bg-[#FEF08A] text-[#854D0E] text-xs font-bold cursor-pointer"
                                  >
                                    Decline Verification
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyKey === `usr-${u.id}`}
                                  onClick={() =>
                                    handleUpdateUser(u.id, { grantCampaignCredit: true })
                                  }
                                  className="px-3.5 py-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0A4DA2] text-xs font-bold cursor-pointer tabular-nums-strict"
                                >
                                  Grant Campaign Credit (+1)
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `usr-${u.id}`}
                                  onClick={() =>
                                    handleUpdateUser(u.id, { toggleAnnualPartner: true })
                                  }
                                  className={`px-3.5 py-1.5 rounded-full border text-xs font-bold cursor-pointer ${
                                    u.providerTier === "ANNUAL"
                                      ? "border-[#86EFAC] bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#15803D]"
                                      : "border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-[#0F172A]"
                                  }`}
                                >
                                  {u.providerTier === "ANNUAL"
                                    ? "Disable Annual Partner"
                                    : "Toggle Annual Partner"}
                                </button>
                              </>
                            )}

                            {!isSelf && u.role !== "ADMIN" && (
                              <>
                                {u.status !== "ACTIVE" && (
                                  <button
                                    type="button"
                                    disabled={busyKey === `usr-${u.id}`}
                                    onClick={() => handleUpdateUser(u.id, { status: "ACTIVE" })}
                                    className="px-3.5 py-1.5 rounded-full border border-[#86EFAC] bg-[#DCFCE7] text-[#15803D] text-xs font-bold cursor-pointer"
                                  >
                                    Activate
                                  </button>
                                )}
                                {u.status !== "BANNED" && (
                                  <button
                                    type="button"
                                    disabled={busyKey === `usr-${u.id}`}
                                    onClick={() => handleUpdateUser(u.id, { status: "BANNED" })}
                                    className="px-3.5 py-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold cursor-pointer"
                                  >
                                    Ban Account
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
