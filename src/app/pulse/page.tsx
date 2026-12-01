"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Contributor {
  id: string;
  name: string;
  scoutPoints: number;
  activeBadge: string | null;
  _count: { createdScholarships: number };
}

interface PopularScholarship {
  id: string;
  title: string;
  provider: string;
  awardAmount: string | null;
  deadlineDate: string | null;
  viewsCount: number;
  _count: { trackers: number; applications: number };
}

interface HotGroup {
  id: string;
  name: string;
  description: string | null;
  category: string;
  inviteCode: string;
  isOfficialProvider: boolean;
  _count: { members: number; messages: number };
}

export default function PulsePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [scholarships, setScholarships] = useState<PopularScholarship[]>([]);
  const [groups, setGroups] = useState<HotGroup[]>([]);

  useEffect(() => {
    fetch("/api/pulse", { cache: "no-store" })
      .then((res) => {
        if (res.status === 401) {
          router.replace("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        setContributors(data.topContributors ?? []);
        setScholarships(data.popularScholarships ?? []);
        setGroups(data.hottestGroups ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <div className="min-h-screen pb-16">
      <section className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 py-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] mb-2">
              Community Pulse
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
              Top Contributors, Trending Grants & Hottest GCs
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-1">
              Live rankings driven by verified student tips, active trackers, and scholar circle discussions.
            </p>
          </div>
          <Link
            href="/rewards"
            className="px-5 py-2.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors self-start sm:self-auto"
          >
            Redeem Scout Points →
          </Link>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Top Contributors */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Top Iskolar Contributors</h2>
            <span className="text-[11px] font-semibold text-[#64748B]">By Scout Points</span>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-[#F8FAFC] animate-pulse" />
              ))}
            </div>
          ) : contributors.length === 0 ? (
            <p className="text-xs text-[#64748B] py-8 text-center">
              No Scout Points awarded yet. Submit a verified scholarship tip on the home feed to claim #1!
            </p>
          ) : (
            <ol className="space-y-2.5">
              {contributors.map((c, idx) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 tabular-nums-strict ${
                        idx === 0
                          ? "bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]"
                          : idx === 1
                            ? "bg-[#E2E8F0] text-[#334155]"
                            : idx === 2
                              ? "bg-[#FFEDD5] text-[#9A3412]"
                              : "bg-white text-[#64748B] border border-[#E2E8F0]"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-[#0F172A] truncate">{c.name}</span>
                        {c.activeBadge && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]">
                            {c.activeBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#64748B]">
                        {c._count.createdScholarships} verified tip{c._count.createdScholarships !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#0A4DA2] tabular-nums-strict shrink-0">
                    {c.scoutPoints} pts
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Popular Scholarships & Hottest GCs */}
        <div className="lg:col-span-7 space-y-8">
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h2 className="text-sm font-bold text-[#0F172A]">Popular Scholarships</h2>
              <Link href="/" className="text-xs font-semibold text-[#0A4DA2] hover:underline">
                Explore all →
              </Link>
            </div>
            {loading ? (
              <div className="h-32 rounded-xl bg-[#F8FAFC] animate-pulse" />
            ) : scholarships.length === 0 ? (
              <p className="text-xs text-[#64748B] py-6 text-center">No published scholarships yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {scholarships.map((s) => (
                  <Link
                    key={s.id}
                    href="/"
                    className="p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#0A4DA2] bg-[#F8FAFC] transition-colors block"
                  >
                    <p className="text-xs font-bold text-[#0F172A] line-clamp-1">{s.title}</p>
                    <p className="text-[11px] text-[#475569] mt-0.5 truncate">{s.provider}</p>
                    <div className="mt-2.5 flex items-center gap-3 text-[11px] font-semibold text-[#0A4DA2] tabular-nums-strict">
                      <span>{s._count.trackers} trackers</span>
                      <span>·</span>
                      <span>{s.viewsCount} views</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h2 className="text-sm font-bold text-[#0F172A]">Hottest Announcement GCs</h2>
              <Link href="/groups" className="text-xs font-semibold text-[#0A4DA2] hover:underline">
                View all circles →
              </Link>
            </div>
            {loading ? (
              <div className="h-32 rounded-xl bg-[#F8FAFC] animate-pulse" />
            ) : groups.length === 0 ? (
              <p className="text-xs text-[#64748B] py-6 text-center">No public Announcement GCs yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {groups.map((g) => (
                  <Link
                    key={g.id}
                    href={`/groups/join?code=${g.inviteCode}`}
                    className="p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#0A4DA2] bg-[#F8FAFC] transition-colors block"
                  >
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-[#0F172A] truncate">{g.name}</p>
                      {g.isOfficialProvider && (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] shrink-0">
                          Official
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#475569] mt-0.5 line-clamp-1">
                      {g.description || g.category}
                    </p>
                    <div className="mt-2.5 flex items-center gap-3 text-[11px] font-semibold text-[#15803D] tabular-nums-strict">
                      <span>{g._count.members} members</span>
                      <span>·</span>
                      <span>{g._count.messages} messages</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
