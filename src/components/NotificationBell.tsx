"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell({ showPoints = false }: { showPoints?: boolean }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [scoutPoints, setScoutPoints] = useState<number | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
      if (typeof data.scoutPoints === "number") {
        setScoutPoints(data.scoutPoints);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadNotifications();
    }, 30000);
    return () => clearInterval(timer);
  }, [loadNotifications]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const markRead = async (id?: string) => {
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { markAllRead: true }),
      });
      loadNotifications();
    } catch {}
  };

  return (
    <div className="flex items-center gap-2" ref={panelRef}>
      {showPoints && scoutPoints !== null && (
        <Link
          href="/rewards"
          title="View Scout Points & Rewards Store"
          className="px-3 py-1.5 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] hover:bg-[#FDE68A]/70 text-xs font-bold flex items-center gap-1.5 transition-colors tabular-nums-strict"
        >
          <span>★</span>
          <span>{scoutPoints} pts</span>
        </Link>
      )}

      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setOpen((prev) => !prev);
            if (!open) loadNotifications();
          }}
          aria-label="Notifications"
          className="relative w-9 h-9 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] flex items-center justify-center text-[#0F172A] transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E8453C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums-strict">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-[#E2E8F0] shadow-xl overflow-hidden z-50">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markRead()}
                  className="text-[11px] font-semibold text-[#0A4DA2] hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#F1F5F9]" data-lenis-prevent>
              {items.length === 0 ? (
                <p className="p-6 text-center text-xs text-[#64748B]">
                  No notifications yet. Track scholarships or submit verified tips to receive updates!
                </p>
              ) : (
                items.map((n) => (
                  <Link
                    key={n.id}
                    href={n.linkUrl || "/dashboard"}
                    onClick={() => {
                      if (!n.isRead) markRead(n.id);
                      setOpen(false);
                    }}
                    className={`block px-4 py-3 transition-colors hover:bg-[#F8FAFC] ${
                      !n.isRead ? "bg-[#EFF6FF]/60" : "bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-[#0F172A]">{n.title}</p>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#0A4DA2] shrink-0 mt-1" />}
                    </div>
                    <p className="text-[11px] text-[#475569] mt-0.5 line-clamp-2">{n.message}</p>
                    <p className="text-[10px] text-[#64748B] mt-1 tabular-nums-strict">
                      {new Date(n.createdAt).toLocaleDateString()}
                    </p>
                  </Link>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
