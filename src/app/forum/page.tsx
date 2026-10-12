"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Comment {
  id: string;
  content: string;
  isAnonymous: boolean;
  createdAt: string;
  author: { id: string; name: string; role: string };
}

interface ForumPost {
  id: string;
  title: string;
  content: string;
  imageUrl: string | null;
  isAnonymous: boolean;
  isResolved: boolean;
  upvotes: number;
  commentCount: number;
  createdAt: string;
  isOwner: boolean;
  author: { id: string; name: string; role: string };
}

export default function ForumPage() {
  const [posts, setPosts] = useState<ForumPost[]>([]);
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
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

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
    // Optimistic UI update
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, upvotes: p.upvotes + 1 } : p))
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
      const data = await res.json();
      if (data.upvotes != null) {
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, upvotes: data.upvotes } : p))
        );
      }
    } catch (err) {
      console.error(err);
      fetchPosts();
    }
  };

  const handleToggleResolved = async (postId: string) => {
    try {
      const res = await fetch(`/api/forum/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggleResolved" }),
      });
      const data = await res.json();
      if (data.isResolved !== undefined) {
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, isResolved: data.isResolved } : p))
        );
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
      const res = await fetch(`/api/forum/${postId}`);
      const data = await res.json();
      if (data.post) {
        setActiveComments(data.post.comments || []);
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
        body: JSON.stringify({ content: commentText, isAnonymous: commentAnonymous }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (data.comment) {
        setActiveComments((prev) => [...prev, data.comment]);
        setCommentText("");
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p))
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Iskolar Community Forum
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Discuss scholarship requirements, essay tips, and ask questions anonymously or with your profile.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition"
        >
          + New Discussion
        </button>
      </div>

      {/* Posts List */}
      {loading ? (
        <div className="text-center py-20 text-gray-500 text-sm">Loading discussions...</div>
      ) : posts.length === 0 ? (
        <div className="text-center py-16 bg-white border border-gray-200 rounded-xl shadow-sm">
          <span className="text-4xl">💬</span>
          <p className="text-gray-700 font-semibold mt-3 text-base">No community discussions yet.</p>
          <p className="text-xs text-gray-400 mt-1">Be the first to ask or share an update with fellow iskolars!</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="mt-4 text-xs font-semibold bg-blue-600 text-white px-3.5 py-2 rounded-lg"
          >
            Create First Post
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <div
              key={post.id}
              className={`bg-white border rounded-xl p-6 shadow-sm transition ${
                post.isResolved ? "border-green-300 bg-green-50/20" : "border-gray-200"
              }`}
            >
              {/* Post Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">
                    {post.isAnonymous ? "👤" : post.author.name[0]}
                  </span>
                  <div>
                    <span className="text-xs font-semibold text-gray-900">
                      {post.author.name}
                    </span>
                    {post.isAnonymous && (
                      <span className="ml-1.5 text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-medium">
                        Anonymous
                      </span>
                    )}
                    <span className="text-gray-400 text-xs ml-2">
                      · {new Date(post.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {post.isResolved ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                      ✓ Resolved
                    </span>
                  ) : null}

                  {post.isOwner && (
                    <button
                      onClick={() => handleToggleResolved(post.id)}
                      className="text-xs text-gray-500 hover:text-green-700 font-medium px-2 py-0.5 border border-gray-200 rounded hover:bg-gray-50 transition"
                    >
                      {post.isResolved ? "Unmark Resolved" : "Mark as Resolved"}
                    </button>
                  )}
                </div>
              </div>

              {/* Title & Content */}
              <h2 className="text-base font-bold text-gray-900 mt-3">{post.title}</h2>
              <p className="text-sm text-gray-700 mt-1.5 whitespace-pre-line">{post.content}</p>

              {/* Post Action Footer */}
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => handleUpvote(post.id)}
                    className="flex items-center gap-1.5 hover:text-blue-600 font-medium cursor-pointer"
                  >
                    <span>▲</span>
                    <span>{post.upvotes} Upvotes</span>
                  </button>

                  <button
                    onClick={() => openComments(post.id)}
                    className="flex items-center gap-1 hover:text-blue-600 font-medium cursor-pointer"
                  >
                    <span>💬</span>
                    <span>{post.commentCount} Comments</span>
                  </button>
                </div>
              </div>

              {/* Collapsible Comments Section */}
              {selectedPostId === post.id && (
                <div className="mt-4 pt-4 border-t border-gray-100 space-y-3 bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Comments ({activeComments.length})
                  </h3>

                  {activeComments.length === 0 ? (
                    <p className="text-xs text-gray-400 italic">No comments yet. Be the first to reply!</p>
                  ) : (
                    <div className="space-y-2">
                      {activeComments.map((c) => (
                        <div key={c.id} className="bg-white p-3 rounded-lg border border-gray-200 text-xs">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-semibold text-gray-800">
                              {c.author.name}
                              {c.isAnonymous && (
                                <span className="ml-1 text-[10px] text-gray-400 font-normal">
                                  (Anonymous)
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-gray-400">
                              {new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                          <p className="text-gray-700">{c.content}</p>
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
                      placeholder="Write a helpful response..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="flex justify-between items-center">
                      <label className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={commentAnonymous}
                          onChange={(e) => setCommentAnonymous(e.target.checked)}
                          className="rounded text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
                        />
                        <span>Reply anonymously</span>
                      </label>
                      <button
                        onClick={() => handleAddComment(post.id)}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-sm"
                      >
                        Reply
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
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Start a Discussion</h2>

            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Topic Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Tips for DOST Interview or Essay Requirements?"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Question / Content *
                </label>
                <textarea
                  required
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Share details, questions, or helpful scholarship advice..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                  />
                  <div>
                    <div className="text-xs font-semibold text-gray-800">Post Anonymously</div>
                    <div className="text-[11px] text-gray-500">
                      Hides your real name and email from other students.
                    </div>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-sm"
                >
                  Publish Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
