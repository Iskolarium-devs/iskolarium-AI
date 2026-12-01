"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckIcon,
  ForumIcon,
  MessageIcon,
  ShieldCheckIcon,
  StudentIcon,
  UsersGroupIcon,
} from "@/components/OutlineIcons";

interface ScholarProfileHubProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

interface AccountInfo {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  role: string;
  avatarUrl: string | null;
  bio: string | null;
  scoutPoints: number;
  activeBadge: string | null;
  createdAt: string;
}

interface MyPost {
  id: string;
  title: string;
  content: string;
  isAnonymous: boolean;
  isResolved: boolean;
  upvotes: number;
  commentsCount: number;
  createdAt: string;
}

interface ContactItem {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  role: string;
  avatarUrl: string | null;
  lastSubject: string;
  lastMessage: string;
  lastAt: string;
  unreadCount: number;
}

interface SuggestedPeer {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string | null;
  sharedGroup: string;
}

type ProfileTab = "eligibility" | "posts" | "contacts" | "account";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.slice(0, 2) || "SK").toUpperCase();
}

function resizeImageToDataUrl(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image file."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable."));
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ScholarProfileHub({ user }: ScholarProfileHubProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>("eligibility");
  const [loading, setLoading] = useState(true);

  // Account & Stats
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [stats, setStats] = useState({
    postsCount: 0,
    resolvedCount: 0,
    contactsCount: 0,
    trackersCount: 0,
  });

  // Avatar upload
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null);

  // Eligibility form
  const [gwa, setGwa] = useState("");
  const [university, setUniversity] = useState("");
  const [program, setProgram] = useState("");
  const [city, setCity] = useState("");
  const [incomeBracket, setIncomeBracket] = useState("");
  const [gwaTouched, setGwaTouched] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Community Posts
  const [posts, setPosts] = useState<MyPost[]>([]);
  const [postFilter, setPostFilter] = useState<"ALL" | "OPEN" | "RESOLVED">("ALL");
  const [togglingPostId, setTogglingPostId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Contacts & Peers
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [suggestedPeers, setSuggestedPeers] = useState<SuggestedPeer[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [composeTarget, setComposeTarget] = useState<{ id: string; name: string; email: string } | null>(null);
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgToast, setMsgToast] = useState<string | null>(null);

  // Account & Security
  const [displayName, setDisplayName] = useState(user.name);
  const [bio, setBio] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountMsg, setAccountMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const loadHub = async () => {
    try {
      const res = await fetch("/api/profile/hub", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (data.account) {
        setAccount(data.account);
        setDisplayName(data.account.name || user.name);
        setBio(data.account.bio || "");
      }
      if (data.profile) {
        setGwa(data.profile.gwa != null ? String(data.profile.gwa) : "");
        setUniversity(data.profile.university || "");
        setProgram(data.profile.program || "");
        setCity(data.profile.city || "");
        setIncomeBracket(data.profile.incomeBracket || "");
      }
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      setContacts(Array.isArray(data.contacts) ? data.contacts : []);
      setSuggestedPeers(Array.isArray(data.suggestedPeers) ? data.suggestedPeers : []);
      if (data.stats) setStats(data.stats);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHub();
  }, []);

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setAvatarMsg("Image must be under 5 MB.");
      return;
    }

    setAvatarBusy(true);
    setAvatarMsg(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      const res = await fetch("/api/profile/hub", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setAccount((prev) => (prev ? { ...prev, avatarUrl: data.account.avatarUrl } : prev));
      window.dispatchEvent(new Event("iskolarium:profile-updated"));
      setAvatarMsg("Photo updated.");
    } catch (err) {
      setAvatarMsg(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    setAvatarMsg(null);
    try {
      const res = await fetch("/api/profile/hub", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: null }),
      });
      if (!res.ok) throw new Error("Failed to remove photo");
      setAccount((prev) => (prev ? { ...prev, avatarUrl: null } : prev));
      window.dispatchEvent(new Event("iskolarium:profile-updated"));
      setAvatarMsg("Photo removed.");
    } catch {
      setAvatarMsg("Could not remove photo.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const parsedGwa = gwa.trim() === "" ? null : Number(gwa);
  const isGwaInvalid =
    gwaTouched &&
    gwa.trim() !== "" &&
    (Number.isNaN(parsedGwa) ||
      parsedGwa! < 1.0 ||
      (parsedGwa! > 5.0 && parsedGwa! < 60) ||
      parsedGwa! > 100);

  const completedFieldsCount = [gwa, university, program, city, incomeBracket].filter(
    (v) => v.trim().length > 0
  ).length;
  const completionPct = Math.round((completedFieldsCount / 5) * 100);

  const handleSaveEligibility = async (e: React.FormEvent) => {
    e.preventDefault();
    setGwaTouched(true);
    setProfileMsg(null);
    if (isGwaInvalid) {
      setProfileMsg({
        text: "Enter a valid GWA on the 1.00–5.00 scale (or 60–100%).",
        type: "error",
      });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gwa: gwa || null,
          university: university || null,
          program: program || null,
          city: city || null,
          incomeBracket: incomeBracket || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to save profile");
      setRedirecting(true);
    } catch (err) {
      setProfileMsg({
        text: err instanceof Error ? err.message : "Error saving profile",
        type: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleResolved = async (postId: string) => {
    setTogglingPostId(postId);
    try {
      const res = await fetch(`/api/forum/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggleResolved" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, isResolved: data.isResolved } : p))
      );
      setStats((s) => ({
        ...s,
        resolvedCount: data.isResolved ? s.resolvedCount + 1 : Math.max(0, s.resolvedCount - 1),
      }));
    } finally {
      setTogglingPostId(null);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      const res = await fetch(`/api/profile/hub?postId=${encodeURIComponent(postId)}`, {
        method: "DELETE",
      });
      if (!res.ok) return;
      const target = posts.find((p) => p.id === postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setConfirmDeleteId(null);
      setStats((s) => ({
        ...s,
        postsCount: Math.max(0, s.postsCount - 1),
        resolvedCount: target?.isResolved ? Math.max(0, s.resolvedCount - 1) : s.resolvedCount,
      }));
    } catch {
      setConfirmDeleteId(null);
    }
  };

  const handleSendQuickMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTarget || !msgSubject.trim() || !msgBody.trim()) return;
    setSendingMsg(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: composeTarget.id,
          subject: msgSubject.trim(),
          content: msgBody.trim(),
          isAnonymous: false,
        }),
      });
      if (!res.ok) throw new Error("Failed to send message");
      setMsgToast(`Message sent to ${composeTarget.name}.`);
      setComposeTarget(null);
      setMsgSubject("");
      setMsgBody("");
      loadHub();
      setTimeout(() => setMsgToast(null), 3500);
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountMsg(null);
    setSavingAccount(true);
    try {
      const res = await fetch("/api/profile/hub", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: displayName, bio }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setAccount((prev) =>
        prev ? { ...prev, name: data.account.name, bio: data.account.bio } : prev
      );
      window.dispatchEvent(new Event("iskolarium:profile-updated"));
      setAccountMsg({ text: "Account details updated.", type: "success" });
    } catch (err) {
      setAccountMsg({
        text: err instanceof Error ? err.message : "Could not update account.",
        type: "error",
      });
    } finally {
      setSavingAccount(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ text: "New passwords do not match.", type: "error" });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile/hub", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update password.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMsg({ text: "Password updated successfully.", type: "success" });
    } catch (err) {
      setPasswordMsg({
        text: err instanceof Error ? err.message : "Failed to update password.",
        type: "error",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  if (redirecting) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="surface-card p-8 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#DCFCE7] border-2 border-[#86EFAC] text-[#15803D] flex items-center justify-center animate-profile-pop">
            <CheckIcon className="w-8 h-8 text-current" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#15803D]">
              Scoring Calibrated
            </span>
            <h1 className="text-2xl font-bold text-[#0F172A]">Profile Saved!</h1>
            <p className="text-xs sm:text-sm text-[#475569] max-w-sm mx-auto leading-relaxed">
              Your Match % scores have been recalculated and are ready to view whenever you&apos;re ready.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setRedirecting(false)}
              className="px-5 py-2.5 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] text-xs font-bold transition-colors cursor-pointer"
            >
              Stay on Profile
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold transition-colors"
            >
              <span>Go to Feed Now →</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-5">
        <div className="surface-card p-6 h-40 animate-pulse bg-white/80" />
        <div className="surface-card p-8 h-72 animate-pulse bg-white/80" />
      </div>
    );
  }

  const shownName = account?.name || user.name;
  const filteredPosts = posts.filter((p) =>
    postFilter === "ALL" ? true : postFilter === "RESOLVED" ? p.isResolved : !p.isResolved
  );
  const q = contactSearch.trim().toLowerCase();
  const filteredContacts = contacts.filter(
    (c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)
  );
  const filteredPeers = suggestedPeers.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sharedGroup.toLowerCase().includes(q)
  );

  const tabs: { id: ProfileTab; label: string; count?: number }[] = [
    { id: "eligibility", label: "Eligibility Profile" },
    { id: "posts", label: "My Community Posts", count: stats.postsCount },
    { id: "contacts", label: "Contacts & Peers", count: stats.contactsCount },
    { id: "account", label: "Account & Security" },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      {/* Top Identity Banner with Avatar Upload */}
      <section className="surface-card gold-hover-surface p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="relative shrink-0">
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
                title="Upload profile picture"
                className="group relative w-20 h-20 rounded-full overflow-hidden border-2 border-[#BFDBFE] bg-[#EFF6FF] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0A4DA2]"
              >
                {account?.avatarUrl ? (
                  <img
                    src={account.avatarUrl}
                    alt={shownName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xl font-bold text-[#0A4DA2]">
                    {getInitials(shownName)}
                  </span>
                )}
                <span className="absolute inset-0 bg-[#0F172A]/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-bold">
                  {avatarBusy ? "Saving..." : "Change"}
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarSelected}
                className="hidden"
              />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] truncate">
                  {shownName}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-[10px] font-bold uppercase tracking-wider">
                  Scholar
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FEF9C3] border border-[#FDE047] text-[#854D0E] text-[10px] font-bold tabular-nums-strict">
                  ★ {account?.scoutPoints ?? 0} pts
                </span>
              </div>
              <p className="text-xs text-[#64748B] truncate">{account?.username ? `@${account.username} · ` : ""}{account?.email || user.email}</p>
              <p className="text-xs sm:text-sm text-[#475569] max-w-xl">
                {account?.bio || "Add a short bio in Account & Security so peers in GCs and the forum know your track."}
              </p>
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-[#0A4DA2] hover:underline cursor-pointer"
                >
                  {account?.avatarUrl ? "Change photo" : "Upload photo"}
                </button>
                {account?.avatarUrl && (
                  <button
                    type="button"
                    disabled={avatarBusy}
                    onClick={handleRemoveAvatar}
                    className="text-xs font-semibold text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                  >
                    Remove
                  </button>
                )}
                {avatarMsg && (
                  <span className="text-xs font-medium text-[#15803D]">{avatarMsg}</span>
                )}
              </div>
            </div>
          </div>

          <Link
            href="/"
            className="px-4 py-2 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#334155] transition-colors self-start sm:self-center shrink-0"
          >
            ← Back to Feed
          </Link>
        </div>

        {/* Quick Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setActiveTab("eligibility")}
            className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#BFDBFE] text-left transition-colors cursor-pointer"
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Eligibility Setup
            </span>
            <span className="text-lg font-bold text-[#0A4DA2] tabular-nums-strict">
              {completionPct}%
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("posts")}
            className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#BFDBFE] text-left transition-colors cursor-pointer"
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Community Posts
            </span>
            <span className="text-lg font-bold text-[#0F172A] tabular-nums-strict">
              {stats.postsCount}{" "}
              <span className="text-xs font-semibold text-[#15803D]">
                ({stats.resolvedCount} resolved)
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("contacts")}
            className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#BFDBFE] text-left transition-colors cursor-pointer"
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Contacts
            </span>
            <span className="text-lg font-bold text-[#0F172A] tabular-nums-strict">
              {stats.contactsCount}
            </span>
          </button>
          <Link
            href="/trackers"
            className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#BFDBFE] text-left transition-colors"
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Saved Trackers
            </span>
            <span className="text-lg font-bold text-[#0F172A] tabular-nums-strict">
              {stats.trackersCount}
            </span>
          </Link>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 flex-wrap bg-white border border-[#E2E8F0] p-1.5 rounded-2xl shadow-xs">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                isActive
                  ? "bg-[#0A4DA2] text-white shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums-strict ${
                    isActive ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#475569]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ELIGIBILITY PROFILE */}
      {activeTab === "eligibility" && (
        <section className="surface-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2E8F0]">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <StudentIcon className="w-4 h-4 text-[#0A4DA2]" />
                <h2 className="text-lg font-bold text-[#0F172A]">Student Eligibility Profile</h2>
              </div>
              <p className="text-xs sm:text-sm text-[#475569]">
                Calibrates your Hybrid Scoring feed (60% GWA proximity + 40% income alignment + residency &amp; major gates).
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-current" />
              <span>{completedFieldsCount}/5 Criteria Set</span>
            </span>
          </div>

          {profileMsg && (
            <div
              className={`p-3.5 rounded-xl text-xs font-semibold border ${
                profileMsg.type === "error"
                  ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                  : "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
              }`}
            >
              {profileMsg.text}
            </div>
          )}

          <form onSubmit={handleSaveEligibility} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  General Weighted Average (GWA)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={gwa}
                  onChange={(e) => setGwa(e.target.value)}
                  onBlur={() => setGwaTouched(true)}
                  placeholder="e.g. 1.75 or 92"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                />
                <span className="block text-[11px] text-[#64748B] mt-1">
                  Philippine 1.00–5.00 scale (or 60–100%).
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Household Income Bracket
                </label>
                <select
                  value={incomeBracket}
                  onChange={(e) => setIncomeBracket(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                >
                  <option value="">Select income tier...</option>
                  <option value="LOW">LOW — Below ₱250,000 / year</option>
                  <option value="MIDDLE">MIDDLE — ₱250,000 – ₱700,000 / year</option>
                  <option value="HIGH">HIGH — Above ₱700,000 / year</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  School / University
                </label>
                <input
                  type="text"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="e.g. Batangas State University"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Degree Major / Program
                </label>
                <input
                  type="text"
                  value={program}
                  onChange={(e) => setProgram(e.target.value)}
                  placeholder="e.g. BS Computer Engineering"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Residency (City / Municipality / Province)
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Batangas City"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {savingProfile ? "Saving..." : "Save Profile & Update Feed"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 2: MY COMMUNITY POSTS */}
      {activeTab === "posts" && (
        <section className="surface-card p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
            <div>
              <div className="flex items-center gap-2">
                <ForumIcon className="w-4 h-4 text-[#0A4DA2]" />
                <h2 className="text-lg font-bold text-[#0F172A]">My Community Posts</h2>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                Track your scholarship Q&amp;As and mark answered questions as resolved so other scholars know.
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {(["ALL", "OPEN", "RESOLVED"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setPostFilter(status)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    postFilter === status
                      ? "bg-[#0A4DA2] text-white border-[#0A4DA2]"
                      : "bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:text-[#0F172A]"
                  }`}
                >
                  {status === "ALL" ? "All" : status === "OPEN" ? "Open" : "Resolved"}
                </button>
              ))}
            </div>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm font-semibold text-[#0F172A]">
                {posts.length === 0
                  ? "You haven't posted in the Community Forum yet."
                  : "No posts match this filter."}
              </p>
              <Link
                href="/forum"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold transition-colors"
              >
                Go to Community Forum →
              </Link>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredPosts.map((post) => (
                <article
                  key={post.id}
                  className="p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/70 hover:border-[#CBD5E1] transition-colors space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                            post.isResolved
                              ? "bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]"
                              : "bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]"
                          }`}
                        >
                          {post.isResolved ? "Resolved ✓" : "Open Question"}
                        </span>
                        {post.isAnonymous && (
                          <span className="px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#64748B] text-[10px] font-semibold">
                            Posted Anonymously
                          </span>
                        )}
                        <span className="text-[11px] text-[#64748B]">
                          {new Date(post.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#0F172A]">
                        {post.title}
                      </h3>
                      <p className="text-xs text-[#475569] line-clamp-2">{post.content}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                    <div className="flex items-center gap-3 text-[11px] font-semibold text-[#64748B] tabular-nums-strict">
                      <span>▲ {post.upvotes} upvotes</span>
                      <span>💬 {post.commentsCount} replies</span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={togglingPostId === post.id}
                        onClick={() => handleToggleResolved(post.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                          post.isResolved
                            ? "bg-white text-[#475569] border-[#CBD5E1] hover:border-[#94A3B8]"
                            : "bg-[#15803D] text-white border-[#15803D] hover:bg-[#166534]"
                        }`}
                      >
                        {togglingPostId === post.id
                          ? "Updating..."
                          : post.isResolved
                            ? "Reopen Post"
                            : "Mark as Resolved ✓"}
                      </button>

                      <Link
                        href="/forum"
                        className="px-3 py-1.5 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0A4DA2] text-[#0A4DA2] text-xs font-semibold transition-colors"
                      >
                        View in Forum
                      </Link>

                      {confirmDeleteId === post.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            className="px-2.5 py-1 rounded-full bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[#475569] text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(post.id)}
                          className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CONTACTS & PEERS */}
      {activeTab === "contacts" && (
        <section className="surface-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
            <div>
              <div className="flex items-center gap-2">
                <UsersGroupIcon className="w-4 h-4 text-[#0A4DA2]" />
                <h2 className="text-lg font-bold text-[#0F172A]">Contacts &amp; Scholar Peers</h2>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                People you&apos;ve messaged and fellow scholars from your Announcement GCs.
              </p>
            </div>
            <input
              type="search"
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              placeholder="Search contacts or groups..."
              className="h-9 px-3.5 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A] focus:outline-none focus:border-[#0A4DA2] w-full sm:w-60"
            />
          </div>

          {msgToast && (
            <div className="p-3 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] text-xs font-semibold">
              {msgToast}
            </div>
          )}

          {/* Recent Direct Message Contacts */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Direct Contacts ({filteredContacts.length})
              </h3>
              <Link href="/messages" className="text-xs font-semibold text-[#0A4DA2] hover:underline">
                Open Full Inbox →
              </Link>
            </div>

            {filteredContacts.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-center text-xs text-[#64748B]">
                No direct message contacts yet. Message a peer below or start a conversation in Messages.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredContacts.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-2xl border border-[#E2E8F0] bg-white hover:border-[#BFDBFE] transition-colors flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {c.avatarUrl ? (
                        <img
                          src={c.avatarUrl}
                          alt={c.name}
                          className="w-10 h-10 rounded-full object-cover border border-[#BFDBFE] shrink-0"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(c.name)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-[#0F172A] truncate">
                            {c.name}
                          </span>
                          {c.unreadCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-[#EF4444] text-white text-[10px] font-bold">
                              {c.unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#0A4DA2] font-mono truncate">{c.username ? `@${c.username}` : c.email}</p>
                        <p className="text-[11px] text-[#475569] truncate mt-1">
                          <strong>{c.lastSubject}:</strong> {c.lastMessage}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setComposeTarget({ id: c.id, name: c.name, email: c.email });
                        setMsgSubject(`Re: ${c.lastSubject}`);
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#EFF6FF] hover:bg-[#0A4DA2] text-[#0A4DA2] hover:text-white text-xs font-bold transition-colors shrink-0 cursor-pointer"
                    >
                      Message
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Suggested Peers from Shared Announcement GCs */}
          {filteredPeers.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-[#E2E8F0]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Peers from Your Announcement GCs
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredPeers.map((peer) => (
                  <div
                    key={peer.id}
                    className="p-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {peer.avatarUrl ? (
                        <img
                          src={peer.avatarUrl}
                          alt={peer.name}
                          className="w-9 h-9 rounded-full object-cover border border-[#CBD5E1] shrink-0"
                        />
                      ) : (
                        <span className="w-9 h-9 rounded-full bg-white text-[#334155] border border-[#CBD5E1] text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(peer.name)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                          {peer.name}
                        </p>
                        <p className="text-[11px] text-[#64748B] truncate">
                          In {peer.sharedGroup}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setComposeTarget({ id: peer.id, name: peer.name, email: peer.email });
                        setMsgSubject(`Hi from ${peer.sharedGroup}`);
                      }}
                      className="px-3 py-1.5 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0A4DA2] text-[#0A4DA2] text-xs font-bold transition-colors shrink-0 cursor-pointer"
                    >
                      Say Hi
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: ACCOUNT & SECURITY */}
      {activeTab === "account" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="surface-card p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0F172A]">Public Identity</h2>
            {accountMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold border ${
                  accountMsg.type === "error"
                    ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                    : "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                }`}
              >
                {accountMsg.text}
              </div>
            )}
            <form onSubmit={handleSaveAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Short Bio <span className="text-[#64748B] font-normal">({bio.length}/200)</span>
                </label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="e.g. 3rd Year Computer Engineering student looking for STEM & LGU scholarships."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
              <button
                type="submit"
                disabled={savingAccount}
                className="px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                {savingAccount ? "Saving..." : "Save Identity"}
              </button>
            </form>
          </section>

          <section className="surface-card p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0F172A]">Change Password</h2>
            {passwordMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold border ${
                  passwordMsg.type === "error"
                    ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                    : "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                }`}
              >
                {passwordMsg.text}
              </div>
            )}
            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
              <button
                type="submit"
                disabled={savingPassword}
                className="px-5 py-2.5 rounded-full bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Quick Message Modal */}
      {composeTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setComposeTarget(null)}
        >
          <div
            className="surface-card w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageIcon className="w-4 h-4 text-[#0A4DA2]" />
                <h3 className="text-base font-bold text-[#0F172A]">
                  Message {composeTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setComposeTarget(null)}
                className="text-xs font-bold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSendQuickMessage} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={msgSubject}
                  onChange={(e) => setMsgSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">Message</label>
                <textarea
                  rows={4}
                  required
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  placeholder="Write your message..."
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setComposeTarget(null)}
                  className="px-4 py-2 rounded-full border border-[#CBD5E1] text-xs font-semibold text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingMsg}
                  className="px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {sendingMsg ? "Sending..." : "Send Message"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
