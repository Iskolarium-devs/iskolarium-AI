"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { InteractiveDotMatrix } from "@/components/motion/InteractiveDotMatrix";
import {
  ArrowUpRightIcon,
  GraduationCapIcon,
  SearchIcon,
  ShieldCheckIcon,
  StudentIcon,
} from "@/components/OutlineIcons";
import {
  ScholarshipCard,
  type ScholarshipItem,
} from "@/components/ScholarshipCard";
import { PipelineShowcase } from "@/components/PipelineShowcase";

type GuestFilter = "ALL" | "CLOSING_SOON" | "LGU" | "CHED_DOST";

function getDaysUntil(deadlineDate: string | null): number | null {
  if (!deadlineDate) return null;
  const diffMs = new Date(deadlineDate).getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function LandingPage() {
  const router = useRouter();
  const heroRef = useRef<HTMLElement | null>(null);

  const [scholarships, setScholarships] = useState<ScholarshipItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<GuestFilter>("ALL");
  const [sortBy, setSortBy] = useState<"NONE" | "CLOSING_SOON">("NONE");

  useGSAP(
    () => {
      if (!heroRef.current) return;
      try {
        const prefersReducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;
        if (prefersReducedMotion) return;

        gsap.from(".hero-anim-item", {
          y: 20,
          opacity: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: "power2.out",
          clearProps: "all",
        });
      } catch {
        // Fallback if motion is unavailable
      }
    },
    { scope: heroRef }
  );

  useEffect(() => {
    let active = true;
    fetch("/api/scholarships/matched?includeExpired=false", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const list: ScholarshipItem[] = Array.isArray(data?.scholarships)
          ? data.scholarships.filter(
              (s: ScholarshipItem) => s.status === "PUBLISHED"
            )
          : [];
        setScholarships(list);
      })
      .catch(() => {
        if (active) setScholarships([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const displayedList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = scholarships.filter((item) => {
      const haystack = `${item.title} ${item.provider}`.toLowerCase();
      if (q && !haystack.includes(q)) return false;

      if (activeFilter === "CLOSING_SOON") {
        const days = getDaysUntil(item.deadlineDate);
        return days !== null && days >= 0 && days <= 14;
      }
      if (activeFilter === "LGU") {
        return /lgu|city|provincial|municipality|batangas|mayor|governor|local/i.test(
          haystack
        );
      }
      if (activeFilter === "CHED_DOST") {
        return /ched|dost|sei|unifast|tes/i.test(haystack);
      }
      return true;
    });

    if (sortBy === "CLOSING_SOON" || activeFilter === "CLOSING_SOON") {
      return [...filtered].sort((a, b) => {
        const da = a.deadlineDate
          ? new Date(a.deadlineDate).getTime()
          : Number.POSITIVE_INFINITY;
        const db = b.deadlineDate
          ? new Date(b.deadlineDate).getTime()
          : Number.POSITIVE_INFINITY;
        return da - db;
      });
    }

    return filtered;
  }, [scholarships, searchQuery, activeFilter, sortBy]);

  const handleRequireLogin = async () => {
    router.push("/login");
  };

  return (
    <div className="relative overflow-hidden w-full text-[#0F172A]">
      {/* Background Interactive Dot Matrix */}
      <InteractiveDotMatrix />

      {/* ── HERO SECTION ── */}
      <section
        ref={heroRef}
        className="relative z-10 w-full border-b border-[#E2E8F0]/80 pt-14 pb-16 sm:pt-20 sm:pb-24"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="hero-anim-item inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#0A4DA2] text-xs font-bold tracking-wide">
            <ShieldCheckIcon className="w-4 h-4 text-[#0A4DA2]" />
            <span>Philippine Scholarship Intelligence</span>
          </div>

          <h1 className="hero-anim-item text-fluid-hero font-bold text-[#0F172A] tracking-tight ray-of-light-container">
            <span className="relative z-10">
              Expanding Access, Opening Opportunities
            </span>
            <span className="ray-of-light-beam" aria-hidden="true" />
          </h1>

          <p className="hero-anim-item text-base sm:text-lg text-[#475569] max-w-2xl mx-auto leading-relaxed">
            Iskolarium turns scattered agency advisories and LGU bulletins into
            verified, ranked scholarship matches calibrated to your Philippine
            GWA, household income tier, and degree program.
          </p>

          <div className="hero-anim-item flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href="#scholarships-section"
              className="px-6 py-3 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
            >
              <span>Explore Scholarships</span>
              <ArrowUpRightIcon className="w-4 h-4 text-white" />
            </a>

            <a
              href="#how-it-works"
              className="px-6 py-3 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F172A] text-[#0F172A] text-sm font-semibold inline-flex items-center justify-center transition-colors"
            >
              How It Works
            </a>
          </div>

          {/* Monochrome Target Campus & Agency Strip */}
          <div className="hero-anim-item pt-10 border-t border-[#E2E8F0]">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#64748B] mb-4">
              Built for Students Across Philippine Campuses &amp; Grant Agencies
            </p>
            <ul className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              {[
                { code: "CHED", name: "Commission on Higher Education" },
                { code: "DOST-SEI", name: "Science Education Institute" },
                { code: "UP System", name: "University of the Philippines" },
                { code: "PUP", name: "Polytechnic University" },
                { code: "BatStateU", name: "Batangas State University" },
                { code: "TUP", name: "Technological University" },
              ].map((inst) => (
                <li
                  key={inst.code}
                  title={inst.name}
                  className="px-3.5 py-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#475569] tracking-tight"
                >
                  {inst.code}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS PIPELINE (#how-it-works) ── */}
      <div className="pt-6 sm:pt-8">
        <PipelineShowcase />
      </div>

      {/* ── SIGN-UP CTA BANNER ── */}
      <section className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        <div className="surface-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
              <StudentIcon className="w-5 h-5 text-[#0A4DA2]" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">
                Unlock Predictive Matching
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
                Create a student account to score your compatibility across
                every verified grant.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-full bg-white border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F8FAFC] flex items-center justify-center transition-colors"
            >
              Log In
            </Link>
            <Link
              href="/register"
              className="min-h-[40px] px-5 py-2 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Get Started</span>
              <ArrowUpRightIcon className="w-3.5 h-3.5 text-white" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── GUEST VERIFIED DIRECTORY EXPLORER ── */}
      <section
        id="scholarships-section"
        className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 md:mt-10 pb-16 sm:pb-24"
      >
        <div className="space-y-1 mb-6">
          <span className="text-xs font-bold uppercase tracking-widest text-[#0A4DA2] block">
            Verified Directory
          </span>
          <h2 className="text-fluid-section font-bold text-[#0F172A]">
            Explore Active Scholarships
          </h2>
          <p className="text-xs sm:text-sm text-[#475569]">
            Browse verified Philippine education grants. Log in to rank results
            by your GWA and income profile.
          </p>
        </div>

        {/* Search & Filter Bar */}
        <div className="surface-card p-4 mb-6 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <SearchIcon className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by scholarship name or provider (e.g., CHED, DOST, Batangas)..."
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "NONE" | "CLOSING_SOON")
              }
              aria-label="Sort scholarships"
              className="px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
            >
              <option value="NONE">Sort: None (Default)</option>
              <option value="CLOSING_SOON">Sort: Soonest Deadline</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "ALL", label: "All Grants" },
                  { id: "CLOSING_SOON", label: "Closing Soon" },
                  { id: "CHED_DOST", label: "CHED / DOST" },
                  { id: "LGU", label: "LGU & Local" },
                ] as { id: GuestFilter; label: string }[]
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setActiveFilter(pill.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    activeFilter === pill.id
                      ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                      : "bg-white text-[#475569] border-[#CBD5E1] hover:border-[#0A4DA2] hover:text-[#0A4DA2]"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] text-[#64748B]">
              Showing{" "}
              <strong className="text-[#0F172A] tabular-nums-strict">
                {displayedList.length}
              </strong>{" "}
              {displayedList.length === 1 ? "scholarship" : "scholarships"}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="surface-card p-6 h-60 animate-pulse bg-white/80"
              />
            ))}
          </div>
        ) : displayedList.length === 0 ? (
          <div className="surface-card p-12 text-center space-y-3">
            <GraduationCapIcon className="w-10 h-10 text-[#64748B] mx-auto" />
            <h3 className="text-base font-bold text-[#0F172A]">
              No matching scholarships found
            </h3>
            <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
              Try clearing search terms or switching filter pills.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setActiveFilter("ALL");
                setSortBy("NONE");
              }}
              className="mt-2 px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch auto-rows-fr">
            {displayedList.map((item) => (
              <ScholarshipCard
                key={item.id}
                item={item}
                hasProfile={false}
                isSavedThis={false}
                isSavingThis={false}
                onSaveAndTrack={handleRequireLogin}
                onDirectApply={handleRequireLogin}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
