"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ForumIcon, CheckIcon } from "@/components/OutlineIcons";

interface Comment {
  id: string;
  content: string;
  isAnonymous: boolean;
  createdAt: string;
  pinnedUntil?: string | null;
  isPinned?: boolean;
  author: { id: string; name: string; username?: string | null; avatarUrl?: string | null; role: string; activeBadge?: string | null };
}

interface ForumPost {
  id: string;
  title: string;
  content: string;
  imageUrl: string | null;
  isAnonymous: boolean;
  isResolved: boolean;
  pinnedUntil?: string | null;
  isPinned?: boolean;
  upvotes: number;
  hasUpvoted?: boolean;
  commentCount: number;
  createdAt: string;
  isOwner: boolean;
  author: { id: string; name: string; username?: string | null; avatarUrl?: string | null; role: string; activeBadge?: string | null };
}

export default function ForumPage() {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [pinCredits, setPinCredits] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Active expanded comments
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [activeComments, setActiveComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [commentAnonymous, setCommentAnonymous] = useState(false);

  const router = useRouter();

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/forum");
      const data = await res.json();
      if (data.posts) {
        setPosts(data.posts);
      }
      if (typeof data.pinCredits === "number") {
        setPinCredits(data.pinCredits);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => {
        if (!res.ok) {
          router.push("/login?callbackUrl=/forum");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data?.user) {
          router.push("/login?callbackUrl=/forum");
        } else {
          fetchPosts();
        }
      })
      .catch(() => {
        router.push("/login?callbackUrl=/forum");
      });
  }, [router]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, isAnonymous }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.ok) {
        setShowCreateModal(false);
        setTitle("");
        setContent("");
        setIsAnonymous(false);
        fetchPosts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpvote = async (postId: string) => {
    const post = posts.find((p) => p.id === postId);
    if (!post || post.hasUpvoted) {
      return;
    }

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, upvotes: p.upvotes + 1, hasUpvoted: true } : p
      )
    );

    try {
      const res = await fetch(`/api/forum/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "upvote" }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) {
        fetchPosts();
      }
    } catch (err) {
      console.error(err);
      fetchPosts();
    }
  };

  const handlePinPost = async (postId: string) => {
    try {
      const res = await fetch(`/api/forum/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pin48h" }),
      });
      if (res.ok) {
        fetchPosts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleResolved = async (postId: string) => {
    try {
      const res = await fetch(`/api/forum/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggleResolved" }),
      });
      if (res.ok) {
        fetchPosts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const openComments = async (postId: string) => {
    if (selectedPostId === postId) {
      setSelectedPostId(null);
      return;
    }
    setSelectedPostId(postId);
    try {
      const res = await fetch(`/api/forum/${postId}/comments`);
      const data = await res.json();
      if (data.comments) {
        setActiveComments(data.comments);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!commentText.trim()) return;
    try {
      const res = await fetch(`/api/forum/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: commentText,
          isAnonymous: commentAnonymous,
        }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setActiveComments((prev) => [...prev, data.comment]);
        setCommentText("");
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p
          )
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-6 border-b-2 border-slate-200">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-100 border border-blue-200 text-blue-900 text-xs font-bold uppercase tracking-wider mb-2">
            <ForumIcon className="w-4 h-4 text-blue-900" />
            <span>Community Questions and Answers</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Scholar Discussion Forum
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Exchange interview experiences, ask about requirements, and help other applicants.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs sm:text-sm border border-amber-600 transition-colors flex items-center justify-center gap-1.5 uppercase tracking-wider"
        >
          <span>New Discussion Topic</span>
        </button>
      </div>

      {/* Posts List */}
      {loading ? (
        <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
          <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-900 animate-spin" />
          <p className="text-sm font-bold text-slate-700">Loading community discussions...</p>
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-16 px-4 bg-white border-2 border-slate-300 max-w-md mx-auto">
          <div className="w-12 h-12 bg-slate-100 flex items-center justify-center mx-auto mb-3 border border-slate-300">
            <ForumIcon className="w-6 h-6 text-slate-600" />
          </div>
          <h2 className="text-base font-bold text-slate-900">No Discussions Yet</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Be the first to ask a scholarship question or share application advice with fellow scholars.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="mt-5 min-h-[44px] px-5 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold border border-blue-950 transition-colors"
          >
            Start First Topic
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <div
              key={post.id}
              className={`bg-white border-2 transition-colors p-5 sm:p-6 ${
                post.isResolved
                  ? "border-amber-400 bg-amber-50/20"
                  : "border-slate-300 hover:border-blue-900"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {!post.isAnonymous && post.author.id !== "anonymous" ? (
                    <Link
                      href={`/scholars/${encodeURIComponent(post.author.username || post.author.id)}`}
                      className="w-8 h-8 rounded-full overflow-hidden bg-blue-100 border border-blue-200 text-blue-950 flex items-center justify-center text-xs font-bold hover:ring-2 hover:ring-[#0A4DA2]/30 transition-all shrink-0"
                      title={`View ${post.author.name}'s profile`}
                    >
                      {post.author.avatarUrl ? (
                        <img
                          src={post.author.avatarUrl}
                          alt={post.author.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        post.author.name[0]
                      )}
                    </Link>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-blue-100 border border-blue-200 text-blue-950 flex items-center justify-center text-xs font-bold shrink-0">
                      U
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {!post.isAnonymous && post.author.id !== "anonymous" ? (
                        <Link
                          href={`/scholars/${encodeURIComponent(post.author.username || post.author.id)}`}
                          className="text-xs sm:text-sm font-bold text-slate-900 hover:text-[#0A4DA2] hover:underline transition-colors"
                        >
                          {post.author.name}
                          {post.author.username && (
                            <span className="ml-1.5 text-[11px] font-mono font-medium text-[#0A4DA2]">
                              @{post.author.username}
                            </span>
                          )}
                        </Link>
                      ) : (
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          {post.author.name}
                        </span>
                      )}
                      {post.author.activeBadge && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                          {post.author.activeBadge}
                        </span>
                      )}
                      {post.isAnonymous && (
                        <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 border border-slate-300 font-mono uppercase">
                          Anonymous
                        </span>
                      )}
                    </div>
                    <span className="text-slate-500 text-[11px]">
                      {new Date(post.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap justify-end">
                  {post.isPinned && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold bg-blue-100 border border-blue-300 text-blue-950 uppercase">
                      Pinned (48h)
                    </span>
                  )}

                  {post.isOwner && !post.isPinned && pinCredits > 0 && (
                    <button
                      onClick={() => handlePinPost(post.id)}
                      className="min-h-[36px] px-3 py-1 text-xs font-bold text-blue-950 border border-blue-300 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                    >
                      Pin 48h ({pinCredits} left)
                    </button>
                  )}

                  {post.isResolved && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold bg-amber-100 border border-amber-300 text-amber-950 uppercase">
                      <CheckIcon className="w-3.5 h-3.5 text-amber-900" />
                      <span>Resolved</span>
                    </span>
                  )}

                  {post.isOwner && (
                    <button
                      onClick={() => handleToggleResolved(post.id)}
                      className="min-h-[36px] px-3 py-1 text-xs font-bold text-slate-700 hover:text-slate-900 border border-slate-300 bg-white hover:bg-slate-50 transition-colors"
                    >
                      {post.isResolved ? "Unmark" : "Mark Resolved"}
                    </button>
                  )}
                </div>
              </div>

              <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-3 leading-snug">
                {post.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-700 mt-2 whitespace-pre-line leading-relaxed">
                {post.content}
              </p>

              {/* Action buttons */}
              <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleUpvote(post.id)}
                    disabled={post.hasUpvoted}
                    title={post.hasUpvoted ? "Already upvoted" : "Upvote this discussion"}
                    className={`min-h-[36px] px-3 py-1 flex items-center gap-1.5 font-bold border transition-colors ${
                      post.hasUpvoted
                        ? "bg-blue-50 border-blue-400 text-blue-900 cursor-default"
                        : "bg-white hover:bg-slate-100 border-slate-200 text-slate-800 cursor-pointer"
                    }`}
                  >
                    <span>▲</span>
                    <span>{post.upvotes} {post.hasUpvoted ? "Upvoted" : "Upvotes"}</span>
                  </button>

                  <button
                    onClick={() => openComments(post.id)}
                    className="min-h-[36px] px-3 py-1 flex items-center gap-1.5 font-bold hover:bg-slate-100 border border-slate-200 text-slate-800 transition-colors cursor-pointer"
                  >
                    <ForumIcon className="w-4 h-4 text-slate-700" />
                    <span>{post.commentCount} Comments</span>
                  </button>
                </div>
              </div>

              {/* Comments drawer */}
              {selectedPostId === post.id && (
                <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 bg-slate-50 p-4 border border-slate-200">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Comments ({activeComments.length})
                  </h3>

                  {activeComments.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">No responses yet. Be the first to comment.</p>
                  ) : (
                    <div className="space-y-2">
                      {activeComments.map((c) => (
                        <div key={c.id} className="bg-white p-3 border border-slate-200 text-xs">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-bold text-slate-900">
                              {c.author.name}
                              {c.isAnonymous && (
                                <span className="ml-1 text-[10px] text-slate-500 font-normal">
                                  (Anonymous)
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                          <p className="text-slate-700 leading-relaxed">{c.content}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add comment input */}
                  <div className="pt-2 flex flex-col gap-2">
                    <textarea
                      rows={2}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Write a clear response or tip..."
                      className="w-full px-3 py-2 bg-white border border-slate-300 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-900"
                    />
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={commentAnonymous}
                          onChange={(e) => setCommentAnonymous(e.target.checked)}
                          className="w-4 h-4 accent-blue-900 cursor-pointer"
                        />
                        <span>Reply anonymously</span>
                      </label>
                      <button
                        onClick={() => handleAddComment(post.id)}
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs border border-blue-950 transition-colors uppercase tracking-wider"
                      >
                        Post Reply
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal for creating a discussion */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white border-2 border-slate-400 max-w-lg w-full p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                Start a Community Discussion
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="w-8 h-8 flex items-center justify-center text-slate-500 hover:text-slate-900 border border-slate-200 hover:bg-slate-100 font-bold"
                aria-label="Close dialog"
              >
                X
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Topic Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Tips for interview prep or indigency certificates?"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-900 min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Details and Content *
                </label>
                <textarea
                  required
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Share details or questions so fellow scholars can advise you..."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-900"
                />
              </div>

              <div className="bg-slate-50 p-3.5 border border-slate-200">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="w-4 h-4 accent-blue-900 cursor-pointer"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-800">Post Anonymously</div>
                    <div className="text-[11px] text-slate-500">
                      Hides your real name and email address from other students.
                    </div>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-bold border border-amber-600 uppercase tracking-wider transition-colors"
                >
                  Publish Discussion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
