"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Message {
  id: string;
  subject: string;
  content: string;
  isAnonymous: boolean;
  isRead: boolean;
  createdAt: string;
  sender?: { id: string; name: string; email: string };
  receiver?: { id: string; name: string; email: string };
}

export default function MessagesPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [box, setBox] = useState<"inbox" | "sent">("inbox");
  const [loading, setLoading] = useState(true);
  const [showCompose, setShowCompose] = useState(false);

  // Compose form state
  const [receiverEmail, setReceiverEmail] = useState("");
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
          receiverEmail,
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
      setReceiverEmail("");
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Private Messages
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Connect privately with peers and mentors. Anonymity options protect your identity.
          </p>
        </div>

        <button
          onClick={() => setShowCompose(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition"
        >
          ✉ Compose Message
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-6 gap-6 text-sm font-semibold">
        <button
          onClick={() => setBox("inbox")}
          className={`pb-3 border-b-2 transition ${
            box === "inbox"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Inbox
        </button>
        <button
          onClick={() => setBox("sent")}
          className={`pb-3 border-b-2 transition ${
            box === "sent"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Sent Messages
        </button>
      </div>

      {/* Messages List */}
      {loading ? (
        <div className="text-center py-20 text-gray-500 text-sm">Loading messages...</div>
      ) : messages.length === 0 ? (
        <div className="text-center py-16 bg-white border border-gray-200 rounded-xl shadow-sm">
          <span className="text-4xl">📬</span>
          <p className="text-gray-700 font-semibold mt-3 text-base">
            No {box === "inbox" ? "received" : "sent"} messages yet.
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Start a private conversation with any registered user by their email address.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow transition"
            >
              <div className="flex justify-between items-start gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-gray-900">
                      {box === "inbox"
                        ? `From: ${m.sender?.name || "Unknown"}`
                        : `To: ${m.receiver?.name || m.receiver?.email || "User"}`}
                    </span>
                    {m.isAnonymous && (
                      <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-medium">
                        Anonymous Sender
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-gray-900 mt-1">{m.subject}</h3>
                </div>

                <span className="text-xs text-gray-400 shrink-0">
                  {new Date(m.createdAt).toLocaleDateString()}
                </span>
              </div>

              <p className="text-sm text-gray-700 mt-2.5 whitespace-pre-line bg-gray-50 p-3 rounded-lg border border-gray-100">
                {m.content}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Compose Modal */}
      {showCompose && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Send a Private Message</h2>

            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleSendMessage} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Recipient User Email *
                </label>
                <input
                  type="email"
                  required
                  value={receiverEmail}
                  onChange={(e) => setReceiverEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Question about scholarship qualifications"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Message Content *
                </label>
                <textarea
                  required
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your private message here..."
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
                    <div className="text-xs font-semibold text-gray-800">Send Anonymously</div>
                    <div className="text-[11px] text-gray-500">
                      The recipient will see &quot;Anonymous Iskolar&quot; without your name or email.
                    </div>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowCompose(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-sm"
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
