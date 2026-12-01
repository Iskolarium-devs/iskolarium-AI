"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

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
  viewsCount: number;
  _count: { trackers: number };
}

interface HotGroup {
  id: string;
  name: string;
  inviteCode: string;
  isOfficialProvider: boolean;
  _count: { members: number; messages: number };
}

const DECK_CARDS = [
  {
    id: "scouts",
    label: "Top Iskouts",
    kicker: "Iskolarboard",
    surface: "bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]",
    kickerColor: "text-[#B45309]",
    titleColor: "text-[#78350F]",
    linkColor: "text-[#B45309] hover:text-[#78350F]",
    dotActive: "bg-[#F59E0B]",
  },
  {
    id: "popular",
    label: "Popular Grants",
    kicker: "Iskolarboard",
    surface: "bg-gradient-to-br from-[#EFF6FF] via-[#DBEAFE] to-[#BFDBFE]",
    kickerColor: "text-[#0A4DA2]",
    titleColor: "text-[#0F172A]",
    linkColor: "text-[#0A4DA2] hover:text-[#083370]",
    dotActive: "bg-[#0A4DA2]",
  },
  {
    id: "gcs",
    label: "Hot GCs",
    kicker: "Iskolarboard",
    surface: "bg-gradient-to-br from-[#ECFDF5] via-[#D1FAE5] to-[#A7F3D0]",
    kickerColor: "text-[#047857]",
    titleColor: "text-[#064E3B]",
    linkColor: "text-[#047857] hover:text-[#064E3B]",
    dotActive: "bg-[#10B981]",
  },
] as const;

const ROTATE_MS = 5500;
const SWIPE_THRESHOLD = 65;

export function CommunityPulseWidget() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [scholarships, setScholarships] = useState<PopularScholarship[]>([]);
  const [groups, setGroups] = useState<HotGroup[]>([]);

  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flickDir, setFlickDir] = useState<-1 | 0 | 1>(0);
  const startPos = useRef<{ x: number; y: number } | null>(null);
  const lockedHorizontal = useRef(false);

  useEffect(() => {
    fetch("/api/pulse", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setContributors(data.topContributors ?? []);
        setScholarships(data.popularScholarships ?? []);
        setGroups(data.hottestGroups ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cycleCard = useCallback((direction: 1 | -1) => {
    setFlickDir(direction);
    setTimeout(() => {
      setActiveIndex((prev) => (prev + direction + DECK_CARDS.length) % DECK_CARDS.length);
      setFlickDir(0);
      setDragX(0);
    }, 210);
  }, []);

  useEffect(() => {
    if (paused || isDragging || loading || flickDir !== 0) return;
    const timer = setInterval(() => {
      cycleCard(1);
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, [paused, isDragging, loading, flickDir, cycleCard]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    startPos.current = { x: e.clientX, y: e.clientY };
    lockedHorizontal.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startPos.current) return;
    const dx = e.clientX - startPos.current.x;
    const dy = e.clientY - startPos.current.y;

    if (!lockedHorizontal.current) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        startPos.current = null;
        return;
      }
      if (Math.abs(dx) > 8) {
        lockedHorizontal.current = true;
        setIsDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        return;
      }
    }

    setDragX(dx);
  };

  const handlePointerEnd = () => {
    if (!startPos.current) return;
    const finalX = dragX;
    startPos.current = null;
    lockedHorizontal.current = false;
    setIsDragging(false);

    if (Math.abs(finalX) >= SWIPE_THRESHOLD) {
      cycleCard(finalX < 0 ? 1 : -1);
    } else {
      setDragX(0);
    }
  };

  const renderCardBody = (id: (typeof DECK_CARDS)[number]["id"]) => {
    if (loading) {
      return (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-[54px] rounded-xl bg-white animate-pulse" />
          ))}
        </div>
      );
    }

    if (id === "scouts") {
      if (contributors.length === 0) {
        return (
          <div className="h-full flex items-center justify-center text-center px-3">
            <p className="text-xs text-[#92400E]">
              Submit a verified scholarship tip to claim #1 on the board.
            </p>
          </div>
        );
      }
      return (
        <div className="space-y-2">
          {contributors.map((c, idx) => (
            <div
              key={c.id}
              className="h-[54px] px-3 rounded-xl bg-white/95 shadow-[0_2px_8px_-4px_rgba(120,53,15,0.12)] flex items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums-strict ${
                    idx === 0
                      ? "bg-[#F97316] text-white"
                      : idx === 1
                        ? "bg-[#FDE68A] text-[#92400E]"
                        : "bg-[#FEF3C7] text-[#B45309]"
                  }`}
                >
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F172A] truncate">{c.name}</p>
                  <p className="text-[10px] text-[#64748B] truncate">
                    {c.activeBadge ? `${c.activeBadge} · ` : ""} {c._count.createdScholarships} tip{c._count.createdScholarships !== 1 ? "s" : ""} </p> </div> </div> <span className="text-[11px] font-bold text-[#92400E] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full tabular-nums-strict shrink-0"> {c.scoutPoints} pts </span> </div> ))} </div> ); }  if (id === "popular") { if (scholarships.length === 0) { return ( <div className="h-full flex items-center justify-center text-center px-3"> <p className="text-xs text-[#0A4DA2]">No trending grants yet.</p> </div> ); } return ( <div className="space-y-2"> {scholarships.map((s) => ( <div key={s.id} className="h-[54px] px-3 rounded-xl bg-white/95 shadow-[0_2px_8px_-4px_rgba(10,77,162,0.12)] flex items-center justify-between gap-2.5" > <div className="min-w-0"> <p className="text-xs font-bold text-[#0F172A] truncate">{s.title}</p> <p className="text-[10px] text-[#64748B] truncate">{s.provider}</p> </div> <span className="text-[11px] font-bold text-[#0A4DA2] bg-[#EFF6FF] px-2.5 py-0.5 rounded-full tabular-nums-strict shrink-0"> {s._count.trackers} tracked </span> </div> ))} </div> ); }  if (groups.length === 0) { return ( <div className="h-full flex items-center justify-center text-center px-3"> <p className="text-xs text-[#047857]">No public GCs yet.</p> </div> ); }  return ( <div className="space-y-2"> {groups.map((g) => ( <Link key={g.id} href={`/groups/join?code=${g.inviteCode}`}
            className="h-[54px] px-3 rounded-xl bg-white/95 hover:bg-white shadow-[0_2px_8px_-4px_rgba(4,120,87,0.14)] transition-all flex items-center justify-between gap-2.5"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-[#0F172A] truncate">{g.name}</p>
                {g.isOfficialProvider && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#10B981] text-white shrink-0">
                    Official
                  </span>
                )}
              </div>
              <p className="text-[10px] text-[#64748B] truncate tabular-nums-strict">
                {g._count.members} members · {g._count.messages} msgs
              </p>
            </div>
            <span className="text-[11px] font-bold text-[#047857] shrink-0">Join →</span>
          </Link>
        ))}
      </div>
    );
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pt-1 pb-1 select-none"
    >
      {/* Stacked Deck Viewport */}
      <div className="relative h-[306px] w-full">
        {DECK_CARDS.map((card, idx) => {
          const offset = (idx - activeIndex + DECK_CARDS.length) % DECK_CARDS.length;
          const isFront = offset === 0;

          let transform = "";
          let opacity = 1;
          let zIndex = 30;
          let shadowClass = "shadow-[0_14px_30px_-14px_rgba(15,23,42,0.18)]";

          if (isFront) {
            const tx = flickDir !== 0 ? flickDir * -130 : dragX;
            const rot = flickDir !== 0 ? flickDir * -8 : dragX * 0.045;
            transform = `translate3d(${tx}px, 0px, 0) rotate(${rot}deg) scale(1)`;
            opacity = flickDir !== 0 ? 0 : 1;
            zIndex = 30;
          } else if (offset === 1) {
            transform = "translate3d(-9px, 9px, 0) rotate(-2.8deg) scale(0.96)";
            opacity = 0.94;
            zIndex = 20;
            shadowClass = "shadow-[0_8px_20px_-12px_rgba(15,23,42,0.12)]";
          } else {
            transform = "translate3d(9px, 15px, 0) rotate(2.8deg) scale(0.92)";
            opacity = 0.84;
            zIndex = 10;
            shadowClass = "shadow-[0_4px_14px_-10px_rgba(15,23,42,0.08)]";
          }

          return (
            <div
              key={card.id}
              onPointerDown={isFront ? handlePointerDown : undefined}
              onPointerMove={isFront ? handlePointerMove : undefined}
              onPointerUp={isFront ? handlePointerEnd : undefined}
              onPointerCancel={isFront ? handlePointerEnd : undefined}
              onClick={!isFront ? () => setActiveIndex(idx) : undefined}
              style={{
                transform,
                opacity,
                zIndex,
                transition:
                  isFront && isDragging
                    ? "none"
                    : "transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease",
              }}
              className={`absolute inset-x-0 top-0 h-[288px] rounded-[22px] flex flex-col overflow-hidden ${card.surface} ${shadowClass}${
                isFront ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-pointer"
              }`}
            >
              {/* Card Header */}
              <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-2 shrink-0">
                <div>
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${card.kickerColor}`}>
                    {card.kicker}
                  </p>
                  <h3 className={`text-sm font-bold leading-tight mt-0.5 ${card.titleColor}`}>
                    {card.label}
                  </h3>
                </div>
                <Link
                  href="/rewards"
                  className={`text-[11px] font-bold hover:underline ${card.linkColor}`} > Rewards → </Link> </div>  {/* Uniform Scrollable Body */} <div className="flex-1 px-4 pb-4 overflow-y-auto" data-lenis-prevent > {renderCardBody(card.id)} </div> </div> ); })} </div>  {/* Minimal deck indicator pills */} <div className="mt-2 flex items-center justify-center gap-1.5"> {DECK_CARDS.map((card, idx) => ( <button key={card.id} type="button" aria-label={`Show ${card.label}`}
            onClick={() => setActiveIndex(idx)}
            className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
              idx === activeIndex ? `w-5 ${card.dotActive}` : "w-1.5 bg-slate-300 hover:bg-slate-400"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
