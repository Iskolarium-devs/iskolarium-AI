"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { UsersGroupIcon, SearchIcon, LinkIcon, CheckIcon, ShieldCheckIcon } from "@/components/OutlineIcons";

interface Group {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string | null;
  category: string;
  announcementOnly: boolean;
  isOfficialProvider?: boolean;
  isPrivate?: boolean;
  creatorId: string;
  creatorName: string;
  userId?: string;
  createdAt: string;
  memberCount: number;
  myRole: "ADMIN" | "MEMBER" | null;
}

const CATEGORIES = ["All", "General", "CHED", "DOST", "Local Gov", "University"];

export function GroupsClient() {
  const router = useRouter();
  const { user, userRole, loading: authLoading } = useAuth();
  const isProvider = userRole === "PROVIDER";
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "General",
    announcementOnly: false,
    isPrivate: false,
  });

  const fetchGroups = useCallback(async () => {
    try {
      const res = await fetch("/api/groups", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setGroups(data.groups ?? []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const ownGroups = isProvider
    ? groups.filter((g) => (user?.id && g.creatorId === user.id) || g.myRole === "ADMIN")
    : groups.filter((g) => g.myRole !== null || (user?.id && g.creatorId === user.id));
  const myGroups = isProvider ? [] : ownGroups;
  const discoverGroups = isProvider ? ownGroups : groups.filter((g) => g.myRole === null && !g.isPrivate);

  const filterGroup = (g: Group) => {
    const matchSearch =
      g.name.toLowerCase().includes(search.toLowerCase()) ||
      (g.description ?? "").toLowerCase().includes(search.toLowerCase());
    const matchCategory = categoryFilter === "All" || g.category === categoryFilter;
    return matchSearch && matchCategory;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error ?? "Failed to create group.");
        return;
      }
      setCreateOpen(false);
      setForm({
        name: "",
        description: "",
        category: "General",
        announcementOnly: false,
        isPrivate: false,
      });
      fetchGroups();
    } catch {
      setCreateError("Network error. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const copyInviteLink = (inviteCode: string) => {
    const url = `${window.location.origin}/groups/join?code=${inviteCode}`;
    navigator.clipboard.writeText(url).catch(() => {});
  };

  return (
    <div className="min-h-screen pb-16">
      <section className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 py-8">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
                <UsersGroupIcon className="w-5 h-5 text-[#0A4DA2]" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] leading-tight">
                  Announcement GCs
                </h1>
                <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                  {isProvider ? "Manage your official scholarship channels, review joined circles, or launch a new announcement GC for applicants and scholars." : "Official provider channels and student-led circles for verified deadlines, requirements, and updates."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="min-h-[40px] px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer"
            >
              <span className="text-base leading-none">+</span>
              <span>Create Announcement GC</span>
            </button>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] pointer-events-none" />
              <input
                type="search"
                aria-label="Search Announcement GCs"
                placeholder="Search circles by name or topic…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full min-h-[42px] pl-10 pr-4 py-2 text-sm rounded-full border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#0A4DA2]"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              {!isProvider && CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
                    categoryFilter === cat
                      ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                      : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 mt-8 space-y-10">
        {(loading || authLoading) ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-white rounded-2xl border border-[#E2E8F0] animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {myGroups.length > 0 && (
              <section aria-labelledby="joined-gcs-heading">
                <h2
                  id="joined-gcs-heading"
                  className="text-xs font-bold text-[#64748B] uppercase tracking-wider mb-3"
                >
                  My Joined GCs ({myGroups.filter(filterGroup).length})
                </h2>
                <div className="space-y-3">
                  {myGroups.filter(filterGroup).map((g) => (
                    <GroupCard key={g.id} group={g} onCopyLink={copyInviteLink} isJoined />
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="discover-gcs-heading">
              <h2
                id="discover-gcs-heading"
                className="text-xs font-bold text-[#64748B] uppercase tracking-wider mb-3"
              >
                {isProvider ? "Your Official GCs" : "Discover Public GCs"}
              </h2>
              {discoverGroups.filter(filterGroup).length === 0 ? (
                <div className="surface-card text-center py-12 px-6 text-[#64748B] text-sm">
                  {isProvider ? "You have no official announcement GCs matching this filter yet." : "No public circles match your current filter. Create one to start sharing announcements!"}
                </div>
              ) : (
                <div className="space-y-3">
                  {discoverGroups.filter(filterGroup).map((g) => (
                    <GroupCard key={g.id} group={g} onCopyLink={copyInviteLink} isJoined={isProvider} isProvider={isProvider} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-gc-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-[#E2E8F0] w-full max-w-md p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            data-lenis-prevent
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h2 id="create-gc-title" className="text-base font-bold text-[#0F172A]">
                Create Announcement GC
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#475569] text-lg font-bold cursor-pointer"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label htmlFor="gc-name" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Group Name <span className="text-[#E8453C]">*</span>
                </label>
                <input
                  id="gc-name"
                  name="name"
                  type="text"
                  maxLength={80}
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. DOST-SEI Scholars PH"
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#0A4DA2]"
                />
                <p className="text-[11px] text-[#64748B] mt-1 tabular-nums-strict">
                  {form.name.length}/80
                </p>
              </div>

              <div>
                <label htmlFor="gc-desc" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Description
                </label>
                <textarea
                  id="gc-desc"
                  name="description"
                  maxLength={250}
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="What scholarship updates will this GC share?"
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#0A4DA2] resize-none"
                />
                <p className="text-[11px] text-[#64748B] mt-1 tabular-nums-strict">
                  {form.description.length}/250
                </p>
              </div>

              <div>
                <label htmlFor="gc-category" className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Category
                </label>
                <select
                  id="gc-category"
                  name="category"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2]"
                >
                  {CATEGORIES.filter((c) => c !== "All").map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#0F172A]">
                  Who Can Join (Visibility)
                </span>
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                    !form.isPrivate
                      ? "bg-[#EFF6FF] border-[#0A4DA2]"
                      : "bg-[#F8FAFC] border-[#E2E8F0]"
                  }`}
                >
                  <input
                    type="radio"
                    name="visibility"
                    checked={!form.isPrivate}
                    onChange={() => setForm((f) => ({ ...f, isPrivate: false }))}
                    className="w-4 h-4 mt-0.5 accent-[#0A4DA2] cursor-pointer"
                  />
                  <span className="text-xs text-[#334155]">
                    <strong className="block text-[#0F172A]">Public (Open to All Students)</strong>
                    Anyone interested or still preparing requirements can discover and join.
                  </span>
                </label>
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                    form.isPrivate
                      ? "bg-[#EFF6FF] border-[#0A4DA2]"
                      : "bg-[#F8FAFC] border-[#E2E8F0]"
                  }`}
                >
                  <input
                    type="radio"
                    name="visibility"
                    checked={form.isPrivate}
                    onChange={() => setForm((f) => ({ ...f, isPrivate: true }))}
                    className="w-4 h-4 mt-0.5 accent-[#0A4DA2] cursor-pointer"
                  />
                  <span className="text-xs text-[#334155]">
                    <strong className="block text-[#0F172A]">Private (Accepted Scholars Only)</strong>
                    Hidden from public discovery. Only accepted applicants of the linked scholarship are admitted.
                  </span>
                </label>
              </div>

              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <input
                  id="gc-announcement-only"
                  name="announcementOnly"
                  type="checkbox"
                  checked={form.announcementOnly}
                  onChange={(e) => setForm((f) => ({ ...f, announcementOnly: e.target.checked }))}
                  className="w-4 h-4 rounded accent-[#0A4DA2] cursor-pointer"
                />
                <label htmlFor="gc-announcement-only" className="flex-1 cursor-pointer">
                  <span className="block text-xs font-semibold text-[#0F172A]">
                    Announcement-Only Mode
                  </span>
                  <span className="block text-[11px] text-[#64748B] mt-0.5">
                    Only group admins can post; members can read announcements.
                  </span>
                </label>
              </div>

              {createError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2 font-semibold">
                  {createError}
                </p>
              )}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="flex-1 min-h-[40px] px-4 py-2 text-xs font-semibold rounded-full border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 min-h-[40px] px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {creating ? "Creating…" : "Create Circle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function GroupCard({
  group,
  onCopyLink,
  isJoined,
  isProvider,
}: {
  group: Group;
  onCopyLink: (code: string) => void;
  isJoined: boolean;
  isProvider?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!group.inviteCode) return;
    onCopyLink(group.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <article className="surface-card-interactive p-4 sm:p-5 flex items-center gap-4">
      <div
        className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 text-white font-bold text-sm"
        style={{ backgroundColor: stringToColor(group.name) }}
        aria-hidden="true"
      >
        {group.name.charAt(0).toUpperCase()}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold text-[#0F172A] truncate">{group.name}</span>
          {group.isOfficialProvider && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] uppercase tracking-wide">
              <ShieldCheckIcon className="w-3 h-3 text-current" />
              <span>Official Provider</span>
            </span>
          )}
          {group.isPrivate && (
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] uppercase tracking-wide">
              Private · Accepted Only
            </span>
          )}
          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0] uppercase tracking-wide">
            {group.category}
          </span>
          {group.announcementOnly && (
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] uppercase tracking-wide">
              Announce-Only
            </span>
          )}
          {group.myRole === "ADMIN" && (
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] uppercase tracking-wide">
              Admin
            </span>
          )}
        </div>
        {group.description && (
          <p className="text-xs text-[#475569] mt-0.5 truncate">{group.description}</p>
        )}
        <p className="text-[11px] text-[#64748B] mt-1 tabular-nums-strict">
          {group.memberCount} member{group.memberCount !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isJoined ? (
          <>
            {(!group.isPrivate || group.myRole === "ADMIN") && group.inviteCode && (
              <button
                type="button"
                onClick={handleCopy}
                title="Copy invite link"
                className="w-9 h-9 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] flex items-center justify-center text-[#475569] transition-colors cursor-pointer"
                aria-label="Copy invite link"
              >
                {copied ? (
                  <CheckIcon className="w-4 h-4 text-[#15803D]" />
                ) : (
                  <LinkIcon className="w-3.5 h-3.5 text-current" />
                )}
              </button>
            )}
            <Link
              href={`/groups/${group.id}`}
              className="min-h-[36px] px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
            >
              Open
            </Link>
          </>
        ) : (
          <Link
            href={`/groups/join?code=${group.inviteCode}`}
            className="min-h-[36px] px-4 py-2 rounded-full bg-white hover:bg-[#F8FAFC] text-[#0F172A] border border-[#CBD5E1] text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            Join
          </Link>
        )}
      </div>
    </article>
  );
}

function stringToColor(str: string): string {
  const palette = [
    "#0A4DA2",
    "#0284C7",
    "#15803D",
    "#D97706",
    "#E8453C",
    "#0F172A",
  ];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return palette[Math.abs(hash) % palette.length];
}
