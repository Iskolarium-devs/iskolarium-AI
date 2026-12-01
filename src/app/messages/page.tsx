"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MessageIcon } from "@/components/OutlineIcons";

interface Message {
  id: string;
  subject: string;
  content: string;
  isAnonymous: boolean;
  isRead: boolean;
  createdAt: string;
  sender?: { id: string; name: string; email: string; username?: string | null; role?: string };
  receiver?: { id: string; name: string; email: string; username?: string | null; role?: string };
}

export default function MessagesPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [box, setBox] = useState<"inbox" | "sent">("inbox");
  const [loading, setLoading] = useState(true);
  const [showCompose, setShowCompose] = useState(false);

  const [receiverUsername, setReceiverUsername] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [formError, setFormError] = useState("");

  const router = useRouter();

  const fetchMessages = async (currentBox: "inbox" | "sent") => {
    try {
      setLoading(true);
      const res = await fetch(`/api/messages?box=${currentBox}`);
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (data.messages) {
        setMessages(data.messages);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages(box);
  }, [box]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverUsername,
          subject,
          content,
          isAnonymous,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to send message");
      }

      setShowCompose(false);
      setReceiverUsername("");
      setSubject("");
      setContent("");
      setIsAnonymous(false);
      setBox("sent");
    } catch (err: unknown) {
      if (err instanceof Error) {
        setFormError(err.message);
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-6 border-b-2 border-slate-200">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-100 border border-blue-200 text-blue-900 text-xs font-bold uppercase tracking-wider mb-2">
            <MessageIcon className="w-4 h-4 text-blue-900" />
            <span>Direct Student Communication</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Direct Messages
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-xl">
            Communicate securely with fellow scholarship applicants, peer mentors, and community coordinators.
          </p>
        </div>

        <button
          onClick={() => setShowCompose(true)}
          className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs sm:text-sm border border-amber-600 transition-colors flex items-center justify-center gap-1.5 uppercase tracking-wider"
        >
          <span>Compose Message</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-6">
        <button
          onClick={() => setBox("inbox")}
          className={`min-h-[44px] px-5 py-2 text-xs sm:text-sm font-bold border transition-colors ${
            box === "inbox"
              ? "bg-blue-900 text-white border-blue-950"
              : "bg-white text-slate-700 hover:bg-slate-50 border-slate-300"
          }`}
        >
          Inbox
        </button>
        <button
          onClick={() => setBox("sent")}
          className={`min-h-[44px] px-5 py-2 text-xs sm:text-sm font-bold border transition-colors ${
            box === "sent"
              ? "bg-blue-900 text-white border-blue-950"
              : "bg-white text-slate-700 hover:bg-slate-50 border-slate-300"
          }`}
        >
          Sent Items
        </button>
      </div>

      {/* Message List */}
      {loading ? (
        <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
          <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-900 animate-spin" />
          <p className="text-sm font-bold text-slate-700">Loading messages...</p>
        </div>
      ) : messages.length === 0 ? (
        <div className="text-center py-16 px-4 bg-white border-2 border-slate-300 max-w-md mx-auto">
          <div className="w-12 h-12 bg-slate-100 flex items-center justify-center mx-auto mb-3 border border-slate-300">
            <MessageIcon className="w-6 h-6 text-slate-600" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            {box === "inbox" ? "Your Inbox is Empty" : "No Sent Messages Yet"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {box === "inbox"
              ? "You currently have no incoming messages."
              : "Messages you send to other scholars will be recorded here."}
          </p>
          <button
            onClick={() => setShowCompose(true)}
            className="mt-5 min-h-[44px] px-5 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold border border-blue-950 transition-colors uppercase tracking-wider"
          >
            Compose New Note
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((m) => {
            const party = box === "inbox" ? m.sender : m.receiver;
            const partyLabel = box === "inbox" ? "From: " : "To: ";

            return (
              <div
                key={m.id}
                className="bg-white border-2 border-slate-300 hover:border-blue-900 transition-colors p-4 sm:p-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-200 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-semibold">{partyLabel}</span>
                    <span className="font-bold text-slate-900">
                      {m.isAnonymous && box === "inbox"
                        ? "Anonymous Student"
                        : party?.name || "Unknown"}
                    </span>
                    {(!m.isAnonymous || box === "sent") && (party?.username ? (
                      <Link href={`/scholars/${party.username}`} className="text-[#0A4DA2] hover:underline font-mono font-semibold">
                        @{party.username}
                      </Link>
                    ) : party?.email ? (
                      <span className="text-slate-500 font-mono">({party.email})</span>
                    ) : null)}
                  </div>
                  <span className="text-slate-500 font-medium">
                    {new Date(m.createdAt).toLocaleString()}
                  </span>
                </div>

                <div className="mt-2.5">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    {m.subject}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-700 mt-1 whitespace-pre-line leading-relaxed">
                    {m.content}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Compose Modal */}
      {showCompose && (
        <div className="fixed inset-0 bg-slate-950/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white border-2 border-slate-400 max-w-lg w-full p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                Send a Direct Message
              </h2>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="w-8 h-8 flex items-center justify-center text-slate-500 hover:text-slate-900 border border-slate-200 hover:bg-slate-100 font-bold"
                aria-label="Close dialog"
              >
                X
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-300 text-red-800 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleSendMessage} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Recipient Username *
                </label>
                <input
                  type="text"
                  required
                  value={receiverUsername}
                  onChange={(e) => setReceiverUsername(e.target.value)}
                  placeholder="@juan_dela_cruz"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-900 min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Question regarding scholarship essay requirements"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-900 min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Message Content *
                </label>
                <textarea
                  required
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Type your message here..."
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
                    <div className="text-xs font-bold text-slate-800">Send Anonymously</div>
                    <div className="text-[11px] text-slate-500">
                      The recipient will see Anonymous Student without revealing your account name.
                    </div>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCompose(false)}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-bold border border-amber-600 uppercase tracking-wider transition-colors"
                >
                  Send Message
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
