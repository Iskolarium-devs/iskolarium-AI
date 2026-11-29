"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { LinkIcon, UsersGroupIcon, BookmarkIcon, ShieldCheckIcon } from "@/components/OutlineIcons";

interface Sender {
  id: string;
  name: string;
}

interface Message {
  id: string;
  content: string;
  senderId: string;
  sender: Sender;
  isPinned: boolean;
  createdAt: string;
}

interface GroupInfo {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string;
  category: string;
  announcementOnly: boolean;
  isOfficialProvider?: boolean;
  isPrivate?: boolean;
  memberCount: number;
  myRole: "ADMIN" | "MEMBER" | null;
}

export default function GroupRoomPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const router = useRouter();
  const [groupInfo, setGroupInfo] = useState<GroupInfo | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pinned, setPinned] = useState<Message[]>([]);
  const [myRole, setMyRole] = useState<"ADMIN" | "MEMBER" | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [composerText, setComposerText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [copied, setCopied] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCurrentUserId(d?.user?.id ?? null))
      .catch(() => {});
  }, []);

  const fetchGroupInfo = useCallback(async () => {
    try {
      const res = await fetch("/api/groups", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const found = (data.groups as GroupInfo[]).find((g) => g.id === groupId);
        if (found) setGroupInfo(found);
      }
    } catch {
      // silent
    }
  }, [groupId]);

  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/messages`, { cache: "no-store" });
      if (!res.ok) {
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        if (res.status === 403) {
          setError("You are not a member of this group. Use an invite link to join.");
        }
        return;
      }
      const data = await res.json();
      setMessages(data.messages ?? []);
      setPinned(data.pinned ?? []);
      setMyRole(data.myRole ?? null);
      if (data.group) setGroupInfo(data.group);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [groupId, router]);

  useEffect(() => {
    fetchGroupInfo();
    fetchMessages();
  }, [fetchGroupInfo, fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Visibility-aware polling every 6 seconds
  useEffect(() => {
    const startPolling = () => {
      if (intervalRef.current) return;
      intervalRef.current = setInterval(() => {
        if (document.visibilityState === "visible") {
          fetchMessages();
        }
      }, 6000);
    };

    const stopPolling = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchMessages();
        startPolling();
      } else {
        stopPolling();
      }
    };

    startPolling();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerText.trim()) return;
    setSending(true);
    setSendError("");
    try {
      const res = await fetch(`/api/groups/${groupId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: composerText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSendError(data.error ?? "Failed to send message.");
        return;
      }
      setComposerText("");
      fetchMessages();
    } catch {
      setSendError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handlePin = async (messageId: string) => {
    try {
      await fetch(`/api/groups/${groupId}/messages/${messageId}/pin`, {
        method: "PATCH",
      });
      fetchMessages();
    } catch {
      // silent
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      const res = await fetch(`/api/groups/${groupId}/messages/${messageId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchMessages();
      }
    } catch {
      // silent
    }
  };

  const handleTogglePrivate = async () => {
    if (!groupInfo) return;
    try {
      const res = await fetch(`/api/groups/${groupId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPrivate: !groupInfo.isPrivate }),
      });
      if (res.ok) {
        fetchGroupInfo();
      }
    } catch {
      // silent
    }
  };

  const handleToggleAnnouncementOnly = async () => {
    if (!groupInfo) return;
    const nextVal = !groupInfo.announcementOnly;
    setGroupInfo((prev) => (prev ? { ...prev, announcementOnly: nextVal } : prev));
    try {
      const res = await fetch(`/api/groups/${groupId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ announcementOnly: nextVal }),
      });
      if (!res.ok) {
        setGroupInfo((prev) => (prev ? { ...prev, announcementOnly: !nextVal } : prev));
      }
    } catch {
      setGroupInfo((prev) => (prev ? { ...prev, announcementOnly: !nextVal } : prev));
    }
  };

  const handleCopyInvite = () => {
    if (!groupInfo) return;
    const url = `${window.location.origin}/groups/join?code=${groupInfo.inviteCode}`;
    if (navigator.clipboard?.writeText) { navigator.clipboard.writeText(url).catch(() => {}); } else { const el = document.createElement("textarea"); el.value = url; document.body.appendChild(el); el.select(); document.execCommand("copy"); document.body.removeChild(el); }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center">
        <div className="text-[#64748B] text-sm font-medium animate-pulse">
          Loading Announcement GC…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4">
        <div className="surface-card p-8 max-w-sm text-center space-y-4">
          <UsersGroupIcon className="w-10 h-10 text-[#64748B] mx-auto" />
          <p className="text-sm text-[#475569]">{error}</p>
          <Link href="/groups" className="text-xs font-semibold text-[#0A4DA2] hover:underline">
            ← Back to Announcement GCs
          </Link>
        </div>
      </div>
    );
  }

  const isAnnouncementOnly = groupInfo?.announcementOnly ?? false;
  const canPost = myRole === "ADMIN" || !isAnnouncementOnly;

  return (
    <div className="min-h-[calc(100vh-88px)] flex flex-col">
      {/* Sticky Room Header */}
      <div className="sticky top-[74px] z-30 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/groups"
              className="w-8 h-8 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] text-[#0F172A] flex items-center justify-center text-sm font-bold shrink-0 transition-colors"
              aria-label="Back to Announcement GCs"
            >
              ←
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-bold text-[#0F172A] truncate">
                  {groupInfo?.name ?? "Announcement GC"}
                </h1>
                {groupInfo?.isOfficialProvider && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] uppercase tracking-wide shrink-0">
                    <ShieldCheckIcon className="w-3 h-3 text-current" />
                    <span>Official Provider</span>
                  </span>
                )}
                {groupInfo?.isPrivate && (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] uppercase tracking-wide shrink-0">
                    Private · Accepted Only
                  </span>
                )}
                {groupInfo?.category && (
                  <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0] uppercase tracking-wide shrink-0">
                    {groupInfo.category}
                  </span>
                )}
                {isAnnouncementOnly && (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] uppercase tracking-wide shrink-0">
                    Announce-Only
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#64748B] tabular-nums-strict">
                Total members: {groupInfo?.memberCount ?? 0}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {groupInfo && (
              <span
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 ${
                  groupInfo.isPrivate
                    ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#0A4DA2]"
                    : "bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]"
                }`}
                title="Visibility is locked when the GC is created"
              >
                <span>{groupInfo.isPrivate ? "Private · Locked" : "Public · Locked"}</span>
              </span>
            )}
            {myRole === "ADMIN" && (
              <button
                type="button"
                onClick={handleToggleAnnouncementOnly}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  isAnnouncementOnly
                    ? "bg-[#FEF3C7] border-[#FDE047] text-[#854D0E] hover:bg-[#FEF9C3]"
                    : "bg-white border-[#CBD5E1] text-[#475569] hover:border-[#0A4DA2] hover:text-[#0A4DA2]"
                }`}
                title="Toggle Announcement-Only Mode"
              >
                <ShieldCheckIcon className="w-3.5 h-3.5 text-current" />
                <span>{isAnnouncementOnly ? "Announce-Only: On" : "Announce-Only: Off"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyInvite}
              className="min-h-[36px] px-4 py-1.5 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0A4DA2] text-[#0F172A] text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              title="Copy invite link"
            >
              <LinkIcon className="w-3.5 h-3.5 text-[#0A4DA2]" />
              <span>{copied ? "Copied!" : "Copy Invite Link"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto w-full flex flex-col flex-1 px-4 sm:px-6 pb-6">
        {/* Sticky Pinned Announcements Banner */}
        {pinned.length > 0 && (
          <div className="mt-4 bg-[#FEF3C7] border border-[#FDE68A] rounded-2xl p-4 space-y-2">
            <p className="text-[10px] font-bold text-[#92400E] uppercase tracking-wider flex items-center gap-1.5">
              <BookmarkIcon className="w-3.5 h-3.5 text-current" />
              <span>Pinned Announcements</span>
            </p>
            {pinned.map((p) => (
              <div
                key={p.id}
                className="text-xs text-[#78350F] leading-relaxed border-t border-[#FDE68A] pt-2"
              >
                <span className="font-bold">{p.sender.name}: </span>
                <span className="whitespace-pre-line">{p.content}</span>
              </div>
            ))}
          </div>
        )}

        {/* Message Feed */}
        <div
          className="flex-1 mt-4 space-y-3 overflow-y-auto min-h-[260px]"
          style={{ maxHeight: "calc(100vh - 300px)" }}
          data-lenis-prevent
        >
          {messages.length === 0 ? (
            <div className="surface-card text-center text-[#64748B] text-sm py-12 px-6">
              No messages yet. {canPost ? "Post the first scholarship update below." : "Waiting for announcements from group admins."}
            </div>
          ) : (
            messages.map((msg) => {
              const isOwn = msg.senderId === currentUserId;
              return (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${isOwn ? "flex-row-reverse" : "flex-row"}`}
                >
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-white text-[11px] font-bold mt-1"
                    style={{ backgroundColor: stringToColor(msg.sender.name) }}
                    aria-hidden="true"
                  >
                    {msg.sender.name.charAt(0).toUpperCase()}
                  </div>
                  <div
                    className={`max-w-[78%] space-y-1 flex flex-col ${
                      isOwn ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="text-[10px] font-semibold text-[#64748B] inline-flex items-center gap-1">
                      <span>{isOwn ? "You" : msg.sender.name}</span>
                      {msg.isPinned && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] text-[9px] font-bold">
                          Pinned
                        </span>
                      )}
                    </span>
                    <div
                      className={`px-4 py-2.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed whitespace-pre-line break-words ${
                        isOwn
                          ? "bg-[#0A4DA2] text-white rounded-tr-sm"
                          : "bg-white border border-[#E2E8F0] text-[#0F172A] rounded-tl-sm"
                      }`}
                    >
                      {msg.content}
                    </div>
                    <div className={`flex items-center gap-2 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
                      <span className="text-[10px] text-[#64748B] tabular-nums-strict">
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {myRole === "ADMIN" && (
                        <button
                          type="button"
                          onClick={() => handlePin(msg.id)}
                          className="text-[10px] text-[#64748B] hover:text-[#92400E] transition-colors cursor-pointer font-semibold"
                        >
                          {msg.isPinned ? "Unpin" : "Pin"}
                        </button>
                      )}
                      {(myRole === "ADMIN" || isOwn) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg.id)}
                          className="text-[10px] text-[#64748B] hover:text-[#B91C1C] transition-colors cursor-pointer font-semibold"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer Bar */}
        <div className="mt-4 surface-card overflow-hidden">
          {canPost ? (
            <form onSubmit={handleSend} className="flex items-end gap-2.5 p-3">
              <textarea
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend(e as unknown as React.FormEvent);
                  }
                }}
                placeholder="Write an announcement or reply… (Enter to send, Shift+Enter for new line)"
                maxLength={1000}
                rows={2}
                className="flex-1 resize-none text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none py-1 px-1 leading-relaxed"
                aria-label="Message composer"
              />
              <button
                type="submit"
                disabled={sending || !composerText.trim()}
                className="min-h-[38px] px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-50 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {sending ? "…" : "Send"}
              </button>
            </form>
          ) : (
            <div className="px-4 py-3.5 text-xs font-semibold text-[#92400E] bg-[#FEF3C7] flex items-center gap-2">
              <ShieldCheckIcon className="w-4 h-4 text-current shrink-0" />
              <span>This is an announcement-only channel. Only group admins can post.</span>
            </div>
          )}
          {sendError && (
            <p className="px-4 pb-2 text-[11px] font-semibold text-[#B91C1C]">{sendError}</p>
          )}
          {canPost && (
            <div className="px-4 pb-2 text-[10px] text-[#64748B] text-right tabular-nums-strict">
              {composerText.length}/1000
            </div>
          )}
        </div>
      </div>
    </div>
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
