"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface ChecklistItem {
  id: string;
  title: string;
  isCompleted: boolean;
}

interface Scholarship {
  id: string;
  title: string;
  provider: string;
  deadlineDate: string | null;
  awardAmount: string | null;
  applicationLink: string;
}

interface Tracker {
  id: string;
  scholarshipId: string;
  status: string;
  progressPercentage: number;
  scholarship: Scholarship;
  checklistItems: ChecklistItem[];
}

export default function TrackersPage() {
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [loading, setLoading] = useState(true);
  const [newItemTitle, setNewItemTitle] = useState<{ [trackerId: string]: string }>({});
  const router = useRouter();

  const fetchTrackers = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/trackers");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (data.trackers) {
        setTrackers(data.trackers);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrackers();
  }, []);

  const toggleItem = async (trackerId: string, itemId: string, currentStatus: boolean) => {
    // Optimistic UI update
    setTrackers((prev) =>
      prev.map((t) => {
        if (t.id !== trackerId) return t;
        const updatedItems = t.checklistItems.map((item) =>
          item.id === itemId ? { ...item, isCompleted: !currentStatus } : item
        );
        const completedCount = updatedItems.filter((i) => i.isCompleted).length;
        const newPct = Math.round((completedCount / updatedItems.length) * 100);
        return {
          ...t,
          progressPercentage: newPct,
          checklistItems: updatedItems,
        };
      })
    );

    try {
      const res = await fetch(`/api/trackers/${trackerId}/checklist/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: !currentStatus }),
      });
      const data = await res.json();
      if (data.tracker) {
        setTrackers((prev) => prev.map((t) => (t.id === trackerId ? data.tracker : t)));
      }
    } catch (err) {
      console.error("Failed to update checklist item:", err);
      fetchTrackers(); // Revert on failure
    }
  };

  const handleAddItem = async (trackerId: string) => {
    const title = newItemTitle[trackerId];
    if (!title || title.trim() === "") return;

    try {
      const res = await fetch(`/api/trackers/${trackerId}/checklist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json();
      if (data.tracker) {
        setTrackers((prev) => prev.map((t) => (t.id === trackerId ? data.tracker : t)));
        setNewItemTitle((prev) => ({ ...prev, [trackerId]: "" }));
      }
    } catch (err) {
      console.error("Failed to add checklist item:", err);
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-gray-500 text-sm">Loading application trackers...</div>;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Application Tracker & Checklists
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Track your required documents, monitor application milestones, and stay ahead of deadlines.
          </p>
        </div>
        <Link
          href="/"
          className="text-xs font-semibold px-3.5 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg border border-blue-200 transition"
        >
          + Track More Scholarships
        </Link>
      </div>

      {trackers.length === 0 ? (
        <div className="text-center py-16 bg-white border border-gray-200 rounded-xl shadow-sm">
          <span className="text-4xl">📋</span>
          <p className="text-gray-700 font-semibold mt-3 text-base">No scholarships being tracked yet.</p>
          <p className="text-xs text-gray-400 mt-1 max-w-md mx-auto">
            Browse our list of scholarships and click &quot;Save & Track&quot; to generate an interactive checklist and automated deadline reminders.
          </p>
          <Link
            href="/"
            className="inline-block mt-5 text-sm font-semibold bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 shadow-sm"
          >
            Browse Scholarships →
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {trackers.map((t) => {
            const pct = Math.round(t.progressPercentage);
            const isFinished = pct === 100;

            return (
              <div
                key={t.id}
                className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm hover:shadow transition"
              >
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
                  <div>
                    <span className="text-xs font-semibold px-2 py-0.5 bg-blue-50 text-blue-700 rounded">
                      {t.scholarship.provider}
                    </span>
                    <h2 className="text-lg font-bold text-gray-900 mt-1">
                      {t.scholarship.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        isFinished
                          ? "bg-green-100 text-green-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {isFinished ? "Ready to Submit (100%)" : `${pct}% Completed`}
                    </span>
                    <a
                      href={t.scholarship.applicationLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Portal Link ↗
                    </a>
                  </div>
                </div>

                {/* Visual Progress Bar */}
                <div className="mt-4">
                  <div className="flex justify-between items-center text-xs text-gray-500 mb-1.5">
                    <span>Requirements Progress</span>
                    <span className="font-semibold text-gray-800">{pct}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div
                      className={`h-2.5 rounded-full transition-all duration-300 ${
                        isFinished ? "bg-green-500" : "bg-blue-600"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Checklist Items */}
                <div className="mt-5 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Document Checklist ({t.checklistItems.filter((i) => i.isCompleted).length} /{" "}
                    {t.checklistItems.length})
                  </h3>

                  <div className="space-y-2">
                    {t.checklistItems.map((item) => (
                      <label
                        key={item.id}
                        className={`flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition ${
                          item.isCompleted
                            ? "bg-gray-50 border-gray-200 text-gray-500 line-through"
                            : "bg-white border-gray-200 hover:border-blue-300 text-gray-800"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={item.isCompleted}
                          onChange={() => toggleItem(t.id, item.id, item.isCompleted)}
                          className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                        />
                        <span className="text-sm select-none">{item.title}</span>
                      </label>
                    ))}
                  </div>

                  {/* Add Custom Item */}
                  <div className="pt-2 flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Add custom requirement (e.g. Essay Draft)..."
                      value={newItemTitle[t.id] || ""}
                      onChange={(e) =>
                        setNewItemTitle((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddItem(t.id);
                        }
                      }}
                      className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddItem(t.id)}
                      className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-lg border border-gray-300"
                    >
                      + Add Item
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
