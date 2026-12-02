"use client";

import { CommunityPulseWidget } from "./CommunityPulseWidget";

import { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { InteractiveDotMatrix } from "@/components/motion/InteractiveDotMatrix";
import {
  GraduationCapIcon,
  StudentIcon,
  ArrowUpRightIcon,
  SearchIcon,
  ShieldCheckIcon,
  CheckIcon,
  UsersGroupIcon,
  BackpackIcon,
  ChalkboardIcon,
  ClockIcon,
} from "@/components/OutlineIcons";
import {
  ScholarshipCard,
  type ScholarshipItem,
  type StudentProfileSummary,
} from "@/components/ScholarshipCard";
import { DirectApplyModal } from "@/components/student/DirectApplyModal";
import { SubmitScholarshipModal } from "@/components/student/SubmitScholarshipModal";
import { PipelineShowcase } from "@/components/PipelineShowcase";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Profile extends StudentProfileSummary {
  gwa: number | null;
  university: string | null;
  program: string | null;
  city: string | null;
  incomeBracket?: string | null;
}

interface GroupSummary {
  id: string;
  name: string;
  category: string;
  announcementOnly: boolean;
  memberCount: number;
  myRole: "ADMIN" | "MEMBER" | null;
}

type SmartFilter = "ALL" | "HIGH_MATCH" | "CLOSING_SOON" | "LGU" | "CHED_DOST" | "SCHOOL";
type BenefitFilter = "ALL" | "CASH_ALLOWANCE" | "TUITION_DISCOUNT" | "BOTH";

function getDaysUntil(deadlineDate: string | null): number | null {
  if (!deadlineDate) return null;
  const diffMs = new Date(deadlineDate).getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function HomeClient() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [scholarships, setScholarships] = useState<ScholarshipItem[]>([]);
  const [hasProfile, setHasProfile] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [filterMatchedOnly, setFilterMatchedOnly] = useState(false);
  const [filterExpired, setFilterExpired] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIncomeFilter, setSelectedIncomeFilter] = useState<string>("ALL");
  const [benefitFilter, setBenefitFilter] = useState<BenefitFilter>("ALL");
  const [smartFilter, setSmartFilter] = useState<SmartFilter>("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [highMatchOnly, setHighMatchOnly] = useState(false);
  const [closingSoonOnly, setClosingSoonOnly] = useState(false);
  const [directApplyOnly, setDirectApplyOnly] = useState(false);
  const [savingTrackerId, setSavingTrackerId] = useState<string | null>(null);
  const [savedSuccessId, setSavedSuccessId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Command Center Right Rail & Left Rail live counts
  const [joinedGroups, setJoinedGroups] = useState<GroupSummary[]>([]);
  const [trackerCount, setTrackerCount] = useState<number>(0);

  // Share to GC modal state
  const [shareItem, setShareItem] = useState<ScholarshipItem | null>(null);
  const [myGroups, setMyGroups] = useState<GroupSummary[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [shareTargetGroupId, setShareTargetGroupId] = useState<string>("");
  const [sharing, setSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);
  const [shareError, setShareError] = useState("");

  // Direct In-App Application modal state
  const [directApplyItem, setDirectApplyItem] = useState<ScholarshipItem | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  const heroRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      if (!heroRef.current || currentUser) return;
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
        // Fallback
      }
    },
    { scope: heroRef, dependencies: [currentUser] }
  );

  // 1. Verify current session and fetch scholarships + sidebar summaries
  const loadData = async (hideExpired: boolean) => {
    try {
      setLoading(true);

      const authRes = await fetch("/api/auth/me", { cache: "no-store" });
      let loggedInUser: User | null = null;
      if (authRes.ok) {
        const authData = await authRes.json();
        loggedInUser = authData?.user || null;
      }
      setCurrentUser(loggedInUser);

      const url = `/api/scholarships/matched?includeExpired=${!hideExpired}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();

      if (data.scholarships) {
        const publishedOnly: ScholarshipItem[] = data.scholarships.filter(
          (s: ScholarshipItem) => s.status === "PUBLISHED"
        );

        if (loggedInUser && data.hasProfile) {
          setScholarships(publishedOnly);
          setHasProfile(true);
          setProfile(data.profile || null);
        } else {
          const guestList = publishedOnly.map((s) => ({
            ...s,
            isMatched: true,
            matchScore: undefined,
          }));
          setScholarships(guestList);
          setHasProfile(false);
          setProfile(null);
        }
      }

      if (loggedInUser) {
        // Fetch student's joined Announcement GCs and Trackers count in parallel
        const [groupsRes, trackersRes] = await Promise.all([
          fetch("/api/groups", { cache: "no-store" }).catch(() => null),
          fetch("/api/trackers", { cache: "no-store" }).catch(() => null),
        ]);

        if (groupsRes?.ok) {
          const gData = await groupsRes.json();
          const joined = (gData.groups ?? []).filter(
            (g: GroupSummary) => g.myRole !== null
          );
          setJoinedGroups(joined);
        }

        if (trackersRes?.ok) {
          const tData = await trackersRes.json();
          setTrackerCount((tData.trackers ?? []).length);
        }
      }
    } catch (err) {
      console.error("Failed to load scholarships:", err);
      setCurrentUser(null);
      setHasProfile(false);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(filterExpired);
  }, [filterExpired]);

  const handleSaveAndTrack = async (scholarshipId: string) => {
    try {
      setSavingTrackerId(scholarshipId);
      const res = await fetch("/api/trackers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scholarshipId }),
      });

      if (res.status === 401) {
        router.push("/login");
        return;
      }

      setSavedSuccessId(scholarshipId);
      setTimeout(() => {
        router.push("/trackers");
      }, 700);
    } catch (err) {
      console.error("Error saving scholarship to tracker:", err);
    } finally {
      setSavingTrackerId(null);
    }
  };

  const handleOpenShareToGC = async (item: ScholarshipItem) => {
    if (!currentUser) {
      router.push("/login");
      return;
    }
    setShareItem(item);
    setShareSuccess(false);
    setShareError("");
    setLoadingGroups(true);
    try {
      const res = await fetch("/api/groups", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const postable = (data.groups ?? []).filter(
          (g: GroupSummary) =>
            g.myRole !== null && (!g.announcementOnly || g.myRole === "ADMIN")
        );
        setMyGroups(postable);
        setShareTargetGroupId(postable[0]?.id ?? "");
      } else {
        setShareError("Could not load your Scholar Circles.");
      }
    } catch {
      setShareError("Network error while loading Scholar Circles.");
    } finally {
      setLoadingGroups(false);
    }
  };

  const handleShareToGC = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareItem || !shareTargetGroupId) return;
    setSharing(true);
    setShareError("");
    try {
      const deadlineText = shareItem.deadlineDate
        ? new Date(shareItem.deadlineDate).toLocaleDateString()
        : "Rolling Evaluation";
      const content = `Scholarship Alert: ${shareItem.title} (${shareItem.provider})\nDeadline: ${deadlineText}\nApply: ${shareItem.applicationLink}`.slice(
        0,
        1000
      );

      const res = await fetch(`/api/groups/${shareTargetGroupId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShareError(data.error ?? "Failed to share scholarship.");
        return;
      }
      setShareSuccess(true);
    } catch {
      setShareError("Network error. Please try again.");
    } finally {
      setSharing(false);
    }
  };

  const handleOpenDirectApply = (item: ScholarshipItem) => {
    if (!currentUser) {
      router.push("/login?callbackUrl=/");
      return;
    }
    setDirectApplyItem(item);
  };

  const handleDirectApplied = (
    scholarshipId: string,
    application: { id: string; status: string }
  ) => {
    setScholarships((prev) =>
      prev.map((s) =>
        s.id === scholarshipId ? { ...s, myApplication: application } : s
      )
    );
    setTrackerCount((c) => c + 1);
  };

  const [sortBy, setSortBy] = useState<"NONE" | "RECOMMENDED" | "CLOSING_SOON" | "HIGHEST_MATCH" | "DIRECT_APPLY">("NONE");

  const matchedCount = useMemo(() => {
    if (!currentUser || !hasProfile) return 0;
    return scholarships.filter((s) => (s.matchScore ?? 0) > 0).length;
  }, [scholarships, currentUser, hasProfile]);

  // Nearest 3 upcoming deadlines for Right Sticky Widget
  const closingSoonList = useMemo(() => {
    return scholarships
      .map((s) => ({ item: s, days: getDaysUntil(s.deadlineDate) }))
      .filter((entry) => entry.days !== null && entry.days >= 0)
      .sort((a, b) => (a.days ?? 999) - (b.days ?? 999))
      .slice(0, 3);
  }, [scholarships]);

  const sponsoredSpotlights = useMemo(() => {
    const nowMs = Date.now();
    return scholarships.filter((item) => {
      if (!item.isSponsored) return false;
      if (item.sponsoredUntil && new Date(item.sponsoredUntil).getTime() < nowMs) return false;
      return true;
    });
  }, [scholarships]);

  const renderSponsoredSpotlight = () => {
    if (sponsoredSpotlights.length === 0) return null;
    return (
      <section aria-label="Featured Partner Scholarships" className="mb-6 space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
            Featured Partner Spotlight
          </span>
          <span className="text-[11px] font-medium text-[#64748B]">Sponsored</span>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {sponsoredSpotlights.slice(0, 2).map((ad) => (
            <div
              key={`ad-${ad.id}`}
              className="rounded-2xl border border-[#FDE68A] bg-gradient-to-r from-[#FFFBEB] via-white to-[#EFF6FF] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#FCD34D] text-[10px] font-bold uppercase tracking-wide">
                    Sponsored
                  </span>
                  <span className="text-xs font-semibold text-[#0A4DA2] truncate">{ad.provider}</span>
                  {ad.awardAmount && (
                    <span className="text-xs font-bold text-[#0F172A]">· {ad.awardAmount}</span>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-[#0F172A] truncate">{ad.title}</h3>
                <p className="text-xs text-[#475569] line-clamp-2">
                  {ad.sponsorTagline || ad.description}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSaveAndTrack(ad.id)}
                  disabled={savingTrackerId === ad.id}
                  className="px-3.5 py-2 rounded-full border border-[#CBD5E1] bg-white hover:border-[#0A4DA2] text-[#0F172A] text-xs font-semibold transition-colors cursor-pointer"
                >
                  {savedSuccessId === ad.id ? "Saved" : "Save & Track"}
                </button>
                {ad.applicationMode === "DIRECT_IN_APP" ? (
                  <button
                    type="button"
                    onClick={() => handleOpenDirectApply(ad)}
                    className="px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Apply Now
                  </button>
                ) : (
                  <a
                    href={ad.applicationLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors"
                  >
                    Learn More
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  };

  // Feed filtering & sorting
  const displayedList = useMemo(() => {
    const filtered = scholarships.filter((s) => {
      if (filterMatchedOnly && currentUser && hasProfile && (s.matchScore ?? 0) === 0) {
        return false;
      }

      if (selectedIncomeFilter !== "ALL") {
        if (s.criteria?.maxIncomeBracket && s.criteria.maxIncomeBracket !== selectedIncomeFilter) {
          return false;
        }
      }

      if (highMatchOnly && currentUser && hasProfile && (s.matchScore ?? 0) < 90) {
        return false;
      }

      if (closingSoonOnly) {
        const days = getDaysUntil(s.deadlineDate);
        if (days === null || days < 0 || days > 21) return false;
      }

      if (directApplyOnly && s.applicationMode !== "DIRECT_IN_APP") {
        return false;
      }

      if (benefitFilter !== "ALL") {
        const bt = (s.benefitType || "BOTH").toUpperCase();
        if (benefitFilter === "CASH_ALLOWANCE" && bt !== "CASH_ALLOWANCE" && bt !== "BOTH") return false;
        if (benefitFilter === "TUITION_DISCOUNT" && bt !== "TUITION_DISCOUNT" && bt !== "BOTH") return false;
        if (benefitFilter === "BOTH" && bt !== "BOTH") return false;
      }

      if (smartFilter === "HIGH_MATCH" && hasProfile) {
        if ((s.matchScore ?? 0) < 90) return false;
      } else if (smartFilter === "CLOSING_SOON") {
        const days = getDaysUntil(s.deadlineDate);
        if (days === null || days < 0 || days > 21) return false;
      } else if (smartFilter === "LGU") {
        const text = `${s.provider} ${s.title} ${s.criteria?.targetCity ?? ""}`.toLowerCase();
        const hasSpecificCity =
          Boolean(s.criteria?.targetCity) &&
          s.criteria?.targetCity?.toLowerCase() !== "any";
        if (
          !hasSpecificCity &&
          !text.includes("lgu") &&
          !text.includes("city") &&
          !text.includes("province") &&
          !text.includes("municipal")
        ) {
          return false;
        }
      } else if (smartFilter === "CHED_DOST") {
        const text = `${s.provider} ${s.title}`.toLowerCase();
        if (!text.includes("ched") && !text.includes("dost")) return false;
      } else if (smartFilter === "SCHOOL") {
        const text = `${s.provider} ${s.title} ${s.schoolName ?? ""}`.toLowerCase();
        const isSchool = s.institutionType === "SCHOOL" || Boolean(s.schoolName) || text.includes("university") || text.includes("college") || text.includes("state u");
        if (!isSchool) return false;
      }

      if (searchQuery.trim() !== "") {
        const query = searchQuery.toLowerCase();
        const matchesTitle = s.title.toLowerCase().includes(query);
        const matchesProvider = s.provider.toLowerCase().includes(query);
        const matchesDesc = s.description.toLowerCase().includes(query);
        const matchesCriteria =
          (s.criteria?.targetProgram?.toLowerCase().includes(query) ?? false) ||
          (s.criteria?.targetUniversity?.toLowerCase().includes(query) ?? false) ||
          (s.criteria?.targetCity?.toLowerCase().includes(query) ?? false) ||
          (s.schoolName?.toLowerCase().includes(query) ?? false);

        if (!matchesTitle && !matchesProvider && !matchesDesc && !matchesCriteria) {
          return false;
        }
      }

      return true;
    });

    if (sortBy === "NONE" && smartFilter !== "CLOSING_SOON") {
      return filtered;
    }

    if (smartFilter === "CLOSING_SOON" || sortBy === "CLOSING_SOON") {
      return [...filtered].sort(
        (a, b) => (getDaysUntil(a.deadlineDate) ?? 999) - (getDaysUntil(b.deadlineDate) ?? 999)
      );
    }

    if (sortBy === "DIRECT_APPLY") {
      return [...filtered].sort((a, b) => {
        const aDirect = a.applicationMode === "DIRECT_IN_APP" ? 1 : 0;
        const bDirect = b.applicationMode === "DIRECT_IN_APP" ? 1 : 0;
        if (bDirect !== aDirect) return bDirect - aDirect;
        return (b.matchScore ?? 0) - (a.matchScore ?? 0);
      });
    }

    if (currentUser && hasProfile) {
      if (sortBy === "HIGHEST_MATCH") {
        return [...filtered].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
      }

      // RECOMMENDED: Urgency-weighted match score
      const getPriority = (item: ScholarshipItem) => {
        const base = item.matchScore ?? 0;
        if (base === 0) return 0;
        const days = getDaysUntil(item.deadlineDate);
        const urgencyBoost =
          days !== null && days >= 0
            ? days <= 7
              ? 8
              : days <= 14
                ? 4
                : days <= 30
                  ? 2
                  : 0
            : 0;
        return base + urgencyBoost;
      };

      return [...filtered].sort((a, b) => getPriority(b) - getPriority(a));
    }

    return filtered;
  }, [
    scholarships,
    filterMatchedOnly,
    currentUser,
    hasProfile,
    searchQuery,
    selectedIncomeFilter,
    benefitFilter,
    smartFilter,
    highMatchOnly,
    closingSoonOnly,
    directApplyOnly,
    sortBy,
  ]);

  const smartFilterPills: { id: SmartFilter; label: string; requiresProfile?: boolean }[] = [
    { id: "ALL", label: hasProfile ? "All Matches" : "All Grants" },
    { id: "LGU", label: "Local / LGU" },
    { id: "CHED_DOST", label: "CHED & DOST" },
    { id: "SCHOOL", label: "School Grants" },
  ];

  const activeAdvancedCount =
    (selectedIncomeFilter !== "ALL" ? 1 : 0) +
    (benefitFilter !== "ALL" ? 1 : 0) +
    (filterMatchedOnly ? 1 : 0) +
    (highMatchOnly ? 1 : 0) +
    (closingSoonOnly ? 1 : 0) +
    (directApplyOnly ? 1 : 0) +
    (!filterExpired ? 1 : 0);

  const resetAdvancedFilters = () => {
    setSelectedIncomeFilter("ALL");
    setBenefitFilter("ALL");
    setFilterMatchedOnly(false);
    setHighMatchOnly(false);
    setClosingSoonOnly(false);
    setDirectApplyOnly(false);
    setFilterExpired(true);
  };

  // Shared Search & Smart Filter Toolbar (Non-clipped modern toolbar)
  const renderFilterControls = () => (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 mb-6 shadow-sm relative z-10 space-y-3.5 gold-hover-surface">
      <search>
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <SearchIcon className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search scholarships by grant, course, university, or city"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search grant, major, school, or city..."
              className="w-full h-10 pl-10 pr-3.5 text-xs sm:text-sm rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap shrink-0">
            <select
              aria-label="Sort scholarships"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-10 px-3.5 text-xs font-semibold rounded-full bg-white border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2] cursor-pointer"
            >
              <option value="NONE">Sort: None (Default)</option>
              <option value="RECOMMENDED">
                {currentUser && hasProfile ? "Sort: Best Fit" : "Sort: Featured"}
              </option>
              <option value="CLOSING_SOON">Sort: Soonest Deadline</option>
              <option value="DIRECT_APPLY">Sort: Direct Apply First</option>
            </select>

            <button
              type="button"
              aria-expanded={showAdvancedFilters}
              onClick={() => setShowAdvancedFilters((prev) => !prev)}
              className={`h-10 px-3.5 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                showAdvancedFilters || activeAdvancedCount > 0
                  ? "bg-[#0F172A] text-white border-[#0F172A]"
                  : "bg-white text-[#334155] border-[#CBD5E1] hover:border-[#94A3B8]"
              }`}
            >
              <span>Filters</span>
              {activeAdvancedCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-white text-[#0F172A] text-[10px] font-extrabold tabular-nums-strict">
                  {activeAdvancedCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </search>

      {/* Clean Category Pills + Active Filter Chips */}
      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {smartFilterPills.map((pill) => {
            if (pill.requiresProfile && !(currentUser && hasProfile)) return null;
            const isActive = smartFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setSmartFilter(pill.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                    : "bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                }`}
              >
                {pill.label}
              </button>
            );
          })}

          {highMatchOnly && (
            <button
              type="button"
              onClick={() => setHighMatchOnly(false)}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] cursor-pointer"
            >
              90%+ Match ×
            </button>
          )}
          {filterMatchedOnly && !highMatchOnly && (
            <button
              type="button"
              onClick={() => setFilterMatchedOnly(false)}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] cursor-pointer"
            >
              Eligible Only ×
            </button>
          )}
          {closingSoonOnly && (
            <button
              type="button"
              onClick={() => setClosingSoonOnly(false)}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] cursor-pointer"
            >
              Closing ≤21d ×
            </button>
          )}
          {directApplyOnly && (
            <button
              type="button"
              onClick={() => setDirectApplyOnly(false)}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] cursor-pointer"
            >
              Direct Apply ×
            </button>
          )}
          {selectedIncomeFilter !== "ALL" && (
            <button
              type="button"
              onClick={() => setSelectedIncomeFilter("ALL")}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1] cursor-pointer"
            >
              Income: {selectedIncomeFilter} ×
            </button>
          )}
        </div>

        {activeAdvancedCount > 0 && (
          <button
            type="button"
            onClick={resetAdvancedFilters}
            className="text-[11px] font-semibold text-[#64748B] hover:text-[#0A4DA2] transition-colors cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B] pt-0.5">
        <span>
          Showing <strong className="text-[#0F172A] tabular-nums-strict">{displayedList.length}</strong>{" "}
          {displayedList.length === 1 ? "scholarship" : "scholarships"}
        </span>
        <span>
          Order:{" "}
          <strong className="text-[#0F172A]">
            {sortBy === "NONE"
              ? "Default (No Sort)"
              : sortBy === "RECOMMENDED"
                ? currentUser && hasProfile
                  ? "Best Fit"
                  : "Featured"
                : sortBy === "CLOSING_SOON"
                  ? "Soonest Deadline"
                  : "Direct Apply First"}
          </strong>
        </span>
      </div>

      {/* Collapsible Advanced Filters Drawer */}
      {showAdvancedFilters && (
        <div className="pt-3.5 mt-1 border-t border-[#E2E8F0] space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {currentUser && hasProfile && (
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Match Threshold
                </span>
                <div className="inline-flex p-0.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => {
                      setFilterMatchedOnly(false);
                      setHighMatchOnly(false);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                      !filterMatchedOnly && !highMatchOnly
                        ? "bg-white text-[#0F172A] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterMatchedOnly(true);
                      setHighMatchOnly(false);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                      filterMatchedOnly && !highMatchOnly
                        ? "bg-white text-[#15803D] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    Eligible
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterMatchedOnly(true);
                      setHighMatchOnly(true);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                      highMatchOnly
                        ? "bg-white text-[#0A4DA2] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    90%+
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Benefit Type
              </span>
              <div className="inline-flex flex-wrap p-0.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0]">
                {(
                  [
                    { id: "ALL", label: "All" },
                    { id: "CASH_ALLOWANCE", label: "Cash / Stipend" },
                    { id: "TUITION_DISCOUNT", label: "Tuition Discount" },
                    { id: "BOTH", label: "Full / Both" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBenefitFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                      benefitFilter === opt.id
                        ? "bg-white text-[#0A4DA2] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="adv-income-filter"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B]"
              >
                Income Tier
              </label>
              <select
                id="adv-income-filter"
                value={selectedIncomeFilter}
                onChange={(e) => setSelectedIncomeFilter(e.target.value)}
                className="w-full h-9 px-3 text-xs font-semibold rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] focus:outline-none focus:border-[#0A4DA2] cursor-pointer"
              >
                <option value="ALL">All Income Tiers</option>
                <option value="LOW">Low Income</option>
                <option value="MIDDLE">Middle Income</option>
                <option value="HIGH">High / Open</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Options
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setClosingSoonOnly((v) => !v)}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-full border transition-colors cursor-pointer ${
                    closingSoonOnly
                      ? "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]"
                      : "bg-white text-[#475569] border-[#CBD5E1] hover:border-[#94A3B8]"
                  }`}
                >
                  Closing ≤21d
                </button>
                <button
                  type="button"
                  onClick={() => setDirectApplyOnly((v) => !v)}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-full border transition-colors cursor-pointer ${
                    directApplyOnly
                      ? "bg-[#EFF6FF] text-[#0A4DA2] border-[#BFDBFE]"
                      : "bg-white text-[#475569] border-[#CBD5E1] hover:border-[#94A3B8]"
                  }`}
                >
                  Direct Apply
                </button>
                <button
                  type="button"
                  onClick={() => setFilterExpired((v) => !v)}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-full border transition-colors cursor-pointer ${
                    !filterExpired
                      ? "bg-[#0F172A] text-white border-[#0F172A]"
                      : "bg-white text-[#475569] border-[#CBD5E1] hover:border-[#94A3B8]"
                  }`}
                >
                  {filterExpired ? "Active Only" : "Including Expired"}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={resetAdvancedFilters}
              className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Reset all filters
            </button>
            <button
              type="button"
              onClick={() => setShowAdvancedFilters(false)}
              className="px-4 py-1.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // Shared Loading Skeletons (Zero CLS)
  const renderSkeletonGrid = (columnsClass: string) => (
    <div className={`grid gap-5 ${columnsClass}`}>
      {[1, 2, 3, 4].map((idx) => (
        <div key={idx} className="surface-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 bg-[#F1F5F9] rounded-full animate-pulse" />
            <div className="h-5 w-20 bg-[#F1F5F9] rounded-full animate-pulse" />
          </div>
          <div className="h-1.5 w-full bg-[#F1F5F9] rounded-full animate-pulse" />
          <div className="space-y-2">
            <div className="h-5 w-4/5 bg-[#F1F5F9] rounded-lg animate-pulse" />
            <div className="h-4 w-full bg-[#F1F5F9] rounded-lg animate-pulse" />
          </div>
          <div className="h-14 w-full bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] animate-pulse" />
          <div className="grid grid-cols-2 gap-2 pt-2">
            <div className="h-9 bg-[#F1F5F9] rounded-full animate-pulse" />
            <div className="h-9 bg-[#F1F5F9] rounded-full animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="relative overflow-hidden w-full text-[#0F172A]">
      {/* Background Interactive Dot Matrix (Scrolls naturally, Monochrome Blue) */}
      <InteractiveDotMatrix />

      {/* ── UNAUTHENTICATED LANDING EXPERIENCE (HERO + 01/04 PIPELINE) ── */}
      {!currentUser && (
        <>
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
                <span className="relative z-10">Expanding Access, Opening Opportunities</span>
                <span className="ray-of-light-beam" aria-hidden="true" />
              </h1>

              <p className="hero-anim-item text-base sm:text-lg text-[#475569] max-w-2xl mx-auto leading-relaxed">
                Iskolarium turns scattered agency advisories and LGU bulletins into verified, ranked scholarship matches calibrated to your Philippine GWA, household income tier, and degree program.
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

          <div className="pt-6 sm:pt-8">
            <PipelineShowcase />
          </div>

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
                    Create a student account to score your compatibility across every verified grant.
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
        </>
      )}

      {/* ── AUTHENTICATED 2-COLUMN SCHOLAR COMMAND CENTER ── */}
      {currentUser ? (
        <section
          id="scholarships-section"
          className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10"
        >
          {/* Aligned Top Command Header & Inline View Toggle */}
          <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#0A4DA2]">
                {hasProfile ? "RECOMMENDED FOR YOU" : "GENERAL CATALOG · PERSONALIZATION PAUSED"}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-0.5">
                {hasProfile
                  ? `${matchedCount} Matched Scholarships`
                  : "Explore Scholarships"}
              </h1>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {/* Clean Inline View Switcher: Predictive Feed vs Saved & Applied */}
              <div className="flex items-center p-1 rounded-full bg-white border border-[#CBD5E1] shadow-xs">
                <Link
                  href="/"
                  aria-current="page"
                  className="px-4 py-1.5 rounded-full bg-[#0A4DA2] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shadow-xs"
                >
                  <BackpackIcon className="w-3.5 h-3.5 text-current" />
                  <span>{hasProfile ? "Predictive Feed" : "General Feed"}</span>
                  <span className="ml-0.5 px-2 py-0.2 rounded-full bg-white text-[#0A4DA2] text-[10px] font-extrabold tabular-nums-strict">
                    {displayedList.length}
                  </span>
                </Link>

                <Link
                  href="/trackers"
                  className="px-4 py-1.5 rounded-full text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <ChalkboardIcon className="w-3.5 h-3.5 text-current" />
                  <span>Saved &amp; Applied</span>
                  <span className="ml-0.5 px-2 py-0.2 rounded-full bg-[#F1F5F9] text-[#475569] text-[10px] font-bold tabular-nums-strict">
                    {trackerCount}
                  </span>
                </Link>
              </div>

              <button
                type="button"
                onClick={() => setSubmitModalOpen(true)}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <span>+ Submit a Tip</span>
                <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-extrabold tabular-nums-strict">
                  +50 Pts
                </span>
              </button>
            </div>
          </div>

          {/* Clean Aligned 2-Column Desktop Grid: Main Stream (1fr) + Right Sticky Rail (320px) */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
            {/* 1. LEFT / MAIN STREAM (1fr) */}
            <div className="min-w-0">
              {currentUser && !hasProfile && (
                <div className="mb-4 rounded-2xl bg-gradient-to-r from-[#EFF6FF] via-[#FFFBEB] to-[#FEF3C7] border border-[#FDE68A] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#92400E]">
                      Personalization is paused — viewing all scholarships unranked
                    </p>
                    <p className="text-[11px] text-[#78350F]">
                      Add your GWA, income tier, and city to unlock Match % scores, eligibility checks, and 90%+ filters.
                    </p>
                  </div>
                  <Link
                    href="/profile"
                    className="px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors self-start sm:self-auto shrink-0"
                  >
                    <span>Unlock Match %</span>
                    <ArrowUpRightIcon className="w-3.5 h-3.5 text-current" />
                  </Link>
                </div>
              )}
              {renderFilterControls()}

              {loading ? (
                renderSkeletonGrid("grid-cols-1 md:grid-cols-2")
              ) : displayedList.length === 0 ? (
                <div className="surface-card p-12 text-center space-y-3">
                  <GraduationCapIcon className="w-10 h-10 text-[#64748B] mx-auto" />
                  <h2 className="text-base font-bold text-[#0F172A]">
                    No matching scholarships found
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
                    Try clearing your search query, switching smart filters, or updating your academic profile.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSmartFilter("ALL");
                      resetAdvancedFilters();
                    }}
                    className="mt-2 px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                </div>
              ) : (
                <>{renderSponsoredSpotlight()}<div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch auto-rows-fr">
                  {displayedList.map((item) => (
                    <ScholarshipCard
                      key={item.id}
                      item={item}
                      hasProfile={Boolean(currentUser && hasProfile)}
                      isSavedThis={savedSuccessId === item.id}
                      isSavingThis={savingTrackerId === item.id}
                      onSaveAndTrack={handleSaveAndTrack}
                      onShareToGC={handleOpenShareToGC}
                      onDirectApply={handleOpenDirectApply}
                      studentProfile={profile}
                    />
                  ))}
                </div></>
              )}
            </div>

            {/* 2. RIGHT STICKY RAIL (320px) */}
            <aside
              aria-label="Profile alignment, deadlines, and circles"
              className="w-full lg:sticky lg:top-[84px] space-y-5"
            >
              {/* Widget A: Profile Alignment Card (Royal Blue) */}
              <div className="rounded-[22px] bg-gradient-to-br from-[#0A4DA2] to-[#083370] text-white p-5 shadow-[0_14px_30px_-14px_rgba(10,77,162,0.45)] space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                    Profile Alignment
                  </h2>
                  {hasProfile && (
                    <Link
                      href="/profile"
                      className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
                    >
                      Edit Profile
                    </Link>
                  )}
                </div>

                {hasProfile && profile ? (
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between py-2 border-b border-white/15">
                      <span className="text-blue-200 font-medium">Current GWA</span>
                      <span className="font-bold text-white tabular-nums-strict">
                        {profile.gwa != null ? profile.gwa.toFixed(2) : "Not set"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-white/15">
                      <span className="text-blue-200 font-medium">Income Tier</span>
                      <span className="font-bold text-[#FDE68A] uppercase tracking-wide">
                        {profile.incomeBracket || "Not set"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-blue-200 font-medium">Residency</span>
                      <span className="font-bold text-white truncate max-w-[150px]">
                        {profile.city || "Not set"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center justify-between py-1.5 border-b border-white/15">
                        <span className="text-blue-200 font-medium">Current GWA</span>
                        <span className="text-[11px] font-semibold text-blue-200/80">Not set</span>
                      </div>
                      <div className="flex items-center justify-between py-1.5 border-b border-white/15">
                        <span className="text-blue-200 font-medium">Income Tier</span>
                        <span className="text-[11px] font-semibold text-blue-200/80">Not set</span>
                      </div>
                      <div className="flex items-center justify-between py-1.5">
                        <span className="text-blue-200 font-medium">Residency</span>
                        <span className="text-[11px] font-semibold text-blue-200/80">Not set</span>
                      </div>
                    </div>
                    <Link
                      href="/profile"
                      className="w-full py-2 px-4 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center justify-center transition-colors"
                    >
                      Set Up Academic Profile
                    </Link>
                  </div>
                )}
              </div>

              {/* Widget B: Iskolarboard Stacked Deck */}
              <CommunityPulseWidget />

              {/* Widget C: Closing Soon Deadlines (Warm Coral Tint) */}
              <div className="rounded-[22px] bg-[#FFF5F5] p-4 shadow-[0_8px_24px_-14px_rgba(232,69,60,0.20)] space-y-3">
                <div className="flex items-center justify-between px-0.5">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#991B1B] inline-flex items-center gap-1.5">
                    <ClockIcon className="w-3.5 h-3.5 text-[#E8453C]" />
                    <span>Closing Soon</span>
                  </h2>
                  <span className="text-[10px] font-bold text-[#B91C1C]/70 uppercase tracking-wider">Top 3</span>
                </div>

                {closingSoonList.length === 0 ? (
                  <p className="text-xs text-[#991B1B]/70 py-2 px-0.5">
                    No upcoming fixed deadlines right now.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {closingSoonList.map(({ item, days }) => (
                      <li
                        key={item.id}
                        className="p-3 rounded-xl bg-white/95 shadow-[0_2px_8px_-4px_rgba(153,27,27,0.10)] flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F172A] truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] truncate">
                            {item.provider}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 tabular-nums-strict ${
                            days !== null && days <= 3
                              ? "bg-[#E8453C] text-white"
                              : days !== null && days <= 14
                                ? "bg-[#F97316] text-white"
                                : "bg-[#EFF6FF] text-[#0A4DA2]"
                          }`}
                        >
                          {days === 0 ? "Today" : `${days}d`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Widget D: My Announcement GCs (Soft Cobalt Tint) */}
              <div className="rounded-[22px] bg-[#F0F7FF] p-4 shadow-[0_8px_24px_-14px_rgba(10,77,162,0.18)] space-y-3">
                <div className="flex items-center justify-between px-0.5">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#0A4DA2]">
                    My Announcement GCs
                  </h2>
                  <Link
                    href="/groups"
                    className="text-[11px] font-bold text-[#0A4DA2] hover:underline"
                  >
                    View All →
                  </Link>
                </div>

                {joinedGroups.length === 0 ? (
                  <div className="space-y-2.5 px-0.5">
                    <p className="text-xs text-[#334155]">
                      Join a student circle for peer scholarship updates and pinned reminders.
                    </p>
                    <Link
                      href="/groups"
                      className="w-full py-2 px-4 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold flex items-center justify-center transition-colors"
                    >
                      Discover GCs
                    </Link>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {joinedGroups.slice(0, 4).map((g) => (
                      <li key={g.id}>
                        <Link
                          href={`/groups/${g.id}`}
                          className="p-3 rounded-xl bg-white/95 hover:bg-white shadow-[0_2px_8px_-4px_rgba(10,77,162,0.10)] flex items-center justify-between gap-2 transition-all"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F172A] truncate">
                              {g.name}
                            </p>
                            <p className="text-[10px] text-[#64748B] tabular-nums-strict">
                              {g.category} · {g.memberCount} members
                            </p>
                          </div>
                          {g.announcementOnly && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold shrink-0">
                              Announce
                            </span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        </section>
      ) : (
        /* ── GUEST PREDICTIVE FEED EXPLORER ── */
        <section
          id="scholarships-section"
          className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 md:mt-10 pb-16 sm:pb-24"
        >
          <div className="space-y-1 mb-6">
            <span className="text-xs font-bold uppercase tracking-widest text-[#0A4DA2] block">
              Verified Directory
            </span>
            <h2 className="text-fluid-section font-bold text-[#0F172A]">
              Explore Active Scholarships
            </h2>
            <p className="text-xs sm:text-sm text-[#475569]">
              Browse verified Philippine education grants. Log in to rank results by your GWA and income profile.
            </p>
          </div>

          {renderFilterControls()}

          {loading ? (
            renderSkeletonGrid("grid-cols-1 md:grid-cols-2")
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
                  setSelectedIncomeFilter("ALL");
                  setSmartFilter("ALL");
                }}
                className="mt-2 px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>{renderSponsoredSpotlight()}<div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch auto-rows-fr">
              {displayedList.map((item) => (
                <ScholarshipCard
                  key={item.id}
                  item={item}
                  hasProfile={false}
                  isSavedThis={savedSuccessId === item.id}
                  isSavingThis={savingTrackerId === item.id}
                  onSaveAndTrack={handleSaveAndTrack}
                  onDirectApply={handleOpenDirectApply}
                />
              ))}
            </div></>
          )}
        </section>
      )}

      {/* Share Scholarship to Scholar Circle Modal */}
      {shareItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-gc-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShareItem(null);
          }}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-[#E2E8F0] w-full max-w-md p-6 space-y-5"
            data-lenis-prevent
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
                  <UsersGroupIcon className="w-4 h-4 text-[#0A4DA2]" />
                </div>
                <div>
                  <h2 id="share-gc-title" className="text-base font-bold text-[#0F172A]">
                    Share to Announcement GC
                  </h2>
                  <p className="text-[11px] text-[#64748B] line-clamp-1">{shareItem.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareItem(null)}
                className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#475569] text-lg font-bold cursor-pointer shrink-0"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            {loadingGroups ? (
              <div className="py-8 text-center text-xs text-[#64748B] animate-pulse">
                Loading your Announcement GCs…
              </div>
            ) : shareSuccess ? (
              <div className="space-y-4 text-center py-2">
                <div className="w-11 h-11 rounded-full bg-[#DCFCE7] border border-[#86EFAC] flex items-center justify-center mx-auto">
                  <CheckIcon className="w-5 h-5 text-[#15803D]" />
                </div>
                <p className="text-sm font-bold text-[#0F172A]">
                  Shared to your Announcement GC!
                </p>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShareItem(null)}
                    className="flex-1 min-h-[40px] px-4 py-2 text-xs font-semibold rounded-full border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    Done
                  </button>
                  <Link
                    href={`/groups/${shareTargetGroupId}`}
                    className="flex-1 min-h-[40px] px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold flex items-center justify-center"
                  >
                    Open GC
                  </Link>
                </div>
              </div>
            ) : myGroups.length === 0 ? (
              <div className="space-y-4 text-center py-2">
                <p className="text-xs text-[#475569] leading-relaxed">
                  You don&apos;t have any joined Announcement GCs where you can post yet. Join or create one first!
                </p>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShareItem(null)}
                    className="flex-1 min-h-[40px] px-4 py-2 text-xs font-semibold rounded-full border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    Close
                  </button>
                  <Link
                    href="/groups"
                    className="flex-1 min-h-[40px] px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold flex items-center justify-center"
                  >
                    Browse GCs
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleShareToGC} className="space-y-4">
                <div>
                  <label
                    htmlFor="share-gc-select"
                    className="block text-xs font-semibold text-[#0F172A] mb-1.5"
                  >
                    Select Announcement GC
                  </label>
                  <select
                    id="share-gc-select"
                    value={shareTargetGroupId}
                    onChange={(e) => setShareTargetGroupId(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0A4DA2]"
                  >
                    {myGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.category})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] space-y-1">
                  <p className="font-bold text-[#0F172A]">Message Preview:</p>
                  <p className="whitespace-pre-line text-[#475569] leading-relaxed break-all">
                    {`Scholarship Alert: ${shareItem.title} (${shareItem.provider})\nDeadline: ${
                      shareItem.deadlineDate
                        ? new Date(shareItem.deadlineDate).toLocaleDateString()
                        : "Rolling Evaluation"
                    }\nApply: ${shareItem.applicationLink}`}
                  </p>
                </div>

                {shareError && (
                  <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2 font-semibold">
                    {shareError}
                  </p>
                )}

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShareItem(null)}
                    className="flex-1 min-h-[40px] px-4 py-2 text-xs font-semibold rounded-full border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sharing || !shareTargetGroupId}
                    className="flex-1 min-h-[40px] px-4 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {sharing ? "Sharing…" : "Post Announcement"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Direct In-App Scholarship Application Modal */}
      {directApplyItem && (
        <DirectApplyModal
          open={Boolean(directApplyItem)}
          scholarship={directApplyItem}
          studentSummary={
            currentUser
              ? {
                  name: currentUser.name,
                  email: currentUser.email,
                  gwa: profile?.gwa ?? null,
                  university: profile?.university ?? null,
                  program: profile?.program ?? null,
                  city: profile?.city ?? null,
                  incomeBracket: profile?.incomeBracket ?? null,
                }
              : null
          }
          onClose={() => setDirectApplyItem(null)}
          onSubmitted={handleDirectApplied}
        />
      )}
    
      <SubmitScholarshipModal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        onSubmitted={() => loadData(filterExpired)}
      />
</div>
  );
}
