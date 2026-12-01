"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ForumIcon, MessageIcon, StudentIcon, UsersGroupIcon } from "@/components/OutlineIcons";

interface ScholarData {
  id: string;
  name: string;
  username: string | null;
  role: string;
  avatarUrl: string | null;
  bio: string | null;
  scoutPoints: number;
  activeBadge: string | null;
  createdAt: string;
  university: string | null;
  program: string | null;
  city: string | null;
}

interface PublicPost {
  id: string;
  title: string;
  content: string;
  isResolved: boolean;
  upvotes: number;
  commentsCount: number;
  createdAt: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.slice(0, 2) || "SK").toUpperCase();
}

export function PublicScholarProfileClient({ handle }: { handle: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [scholar, setScholar] = useState<ScholarData | null>(null);
  const [posts, setPosts] = useState<PublicPost[]>([]);
  const [isSelf, setIsSelf] = useState(false);
  const [isContact, setIsContact] = useState(false);
  const [contactBusy, setContactBusy] = useState(false);

  const [composeOpen, setComposeOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    fetch(`/api/scholars/${encodeURIComponent(handle)}`, { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.push(`/login?callbackUrl=/scholars/${encodeURIComponent(handle)}`);
          return null;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Scholar profile not found.");
        return data;
      })
      .then((data) => {
        if (!data) return;
        setScholar(data.scholar);
        setPosts(data.posts || []);
        setIsSelf(Boolean(data.isSelf));
        setIsContact(Boolean(data.isContact));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load profile."))
      .finally(() => setLoading(false));
  }, [handle, router]);

  const handleToggleContact = async () => {
    if (!scholar) return;
    setContactBusy(true);
    try {
      const res = isContact
        ? await fetch(`/api/contacts?contactId=${encodeURIComponent(scholar.id)}`, {
            method: "DELETE",
          })
        : await fetch("/api/contacts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contactId: scholar.id }),
          });
      if (res.ok) {
        const next = !isContact;
        setIsContact(next);
        setToast(next ? `Added ${scholar.name} to your contacts.` : `Removed ${scholar.name} from contacts.`);
        setTimeout(() => setToast(""), 3000);
      }
    } finally {
      setContactBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scholar || !subject.trim() || !content.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: scholar.id,
          subject: subject.trim(),
          content: content.trim(),
          isAnonymous: false,
        }),
      });
      if (res.ok) {
        setComposeOpen(false);
        setSubject("");
        setContent("");
        setToast(`Direct message sent to ${scholar.username ? `@${scholar.username}` : scholar.name}.`);
        setTimeout(() => setToast(""), 3500);
      }
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-4">
        <div className="surface-card p-8 h-48 animate-pulse bg-white/80" />
        <div className="surface-card p-8 h-56 animate-pulse bg-white/80" />
      </div>
    );
  }

  if (error || !scholar) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="surface-card p-8 space-y-4">
          <h1 className="text-xl font-bold text-[#0F172A]">Scholar Profile Unavailable</h1>
          <p className="text-sm text-[#64748B]">{error || "We could not find this user."}</p>
          <Link
            href="/forum"
            className="inline-flex px-5 py-2.5 rounded-full bg-[#0A4DA2] text-white text-xs font-bold"
          >
            ← Back to Community Forum
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/forum"
          className="text-xs font-semibold text-[#475569] hover:text-[#0A4DA2] transition-colors"
        >
          ← Back to Community Forum
        </Link>
        {isSelf && (
          <Link
            href="/profile"
            className="px-3.5 py-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold"
          >
            Edit My Profile Hub
          </Link>
        )}
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] text-xs font-semibold">
          {toast}
        </div>
      )}

      <section className="surface-card gold-hover-surface p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            {scholar.avatarUrl ? (
              <img
                src={scholar.avatarUrl}
                alt={scholar.name}
                className="w-20 h-20 rounded-full object-cover border-2 border-[#BFDBFE] shrink-0"
              />
            ) : (
              <span className="w-20 h-20 rounded-full bg-[#EFF6FF] border-2 border-[#BFDBFE] text-[#0A4DA2] text-xl font-bold flex items-center justify-center shrink-0">
                {getInitials(scholar.name)}
              </span>
            )}

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">{scholar.name}</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-[10px] font-bold uppercase">
                  {scholar.role === "PROVIDER" ? "Provider" : "Scholar"}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FEF9C3] border border-[#FDE047] text-[#854D0E] text-[10px] font-bold tabular-nums-strict">
                  ★ {scholar.scoutPoints} pts
                </span>
              </div>

              {scholar.username && (
                <p className="text-xs font-mono font-semibold text-[#0A4DA2]">
                  @{scholar.username}
                </p>
              )}

              <p className="text-xs sm:text-sm text-[#475569] max-w-xl leading-relaxed">
                {scholar.bio || "Iskolarium community member."}
              </p>

              {(scholar.university || scholar.program || scholar.city) && (
                <div className="flex items-center gap-2 flex-wrap pt-1 text-[11px] font-medium text-[#475569]">
                  {scholar.program && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0]">
                      <StudentIcon className="w-3 h-3 text-[#0A4DA2]" />
                      {scholar.program}
                    </span>
                  )}
                  {scholar.university && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0]">
                      {scholar.university}
                    </span>
                  )}
                  {scholar.city && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0]">
                      {scholar.city}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {!isSelf && (
            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              <button
                type="button"
                disabled={contactBusy}
                onClick={handleToggleContact}
                className={`px-4 py-2.5 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isContact
                    ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC] hover:bg-[#BBF7D0]"
                    : "bg-white text-[#0F172A] border-[#CBD5E1] hover:border-[#0A4DA2] hover:text-[#0A4DA2]"
                }`}
              >
                <UsersGroupIcon className="w-3.5 h-3.5 text-current" />
                <span>
                  {contactBusy ? "Updating..." : isContact ? "In Contacts ✓" : "Add to Contacts"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setComposeOpen(true)}
                className="px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <MessageIcon className="w-3.5 h-3.5 text-current" />
                <span>Message</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="surface-card p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-2">
            <ForumIcon className="w-4 h-4 text-[#0A4DA2]" />
            <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
              Community Posts ({posts.length})
            </h2>
          </div>
          <Link href="/forum" className="text-xs font-semibold text-[#0A4DA2] hover:underline">
            View Forum →
          </Link>
        </div>

        {posts.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#64748B] py-6 text-center">
            No public community posts yet.
          </p>
        ) : (
          <div className="space-y-3">
            {posts.map((post) => (
              <article
                key={post.id}
                className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      post.isResolved
                        ? "bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]"
                        : "bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]"
                    }`}
                  >
                    {post.isResolved ? "Resolved ✓" : "Open"}
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    {new Date(post.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#0F172A]">{post.title}</h3>
                <p className="text-xs text-[#475569] line-clamp-3">{post.content}</p>
                <div className="flex items-center gap-3 text-[11px] font-semibold text-[#64748B] pt-1">
                  <span>▲ {post.upvotes} upvotes</span>
                  <span>💬 {post.commentsCount} replies</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {composeOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setComposeOpen(false)}
        >
          <div
            className="surface-card w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Message {scholar.name}</h3>
                {scholar.username && (
                  <p className="text-xs font-mono text-[#0A4DA2]">@{scholar.username}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="text-xs font-bold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSendMessage} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Question about your scholarship tip"
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">Message</label>
                <textarea
                  rows={4}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your message..."
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0A4DA2]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="px-4 py-2 rounded-full border border-[#CBD5E1] text-xs font-semibold text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="px-5 py-2 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {sending ? "Sending..." : "Send Message"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
