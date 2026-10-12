"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Criteria {
  id?: string;
  minGwa: number | null;
  targetUniversity: string | null;
  targetProgram: string | null;
  targetCity: string | null;
  maxIncomeBracket: string | null;
}

interface Scholarship {
  id: string;
  title: string;
  provider: string;
  description: string;
  awardAmount: string | null;
  deadlineDate: string | null;
  applicationLink: string;
  status: "DRAFT" | "PUBLISHED";
  criteria: Criteria | null;
  createdAt: string;
}

export default function AdminScholarshipsPage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [provider, setProvider] = useState("");
  const [description, setDescription] = useState("");
  const [awardAmount, setAwardAmount] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [applicationLink, setApplicationLink] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");

  // Criteria fields
  const [minGwa, setMinGwa] = useState("");
  const [targetUniversity, setTargetUniversity] = useState("");
  const [targetProgram, setTargetProgram] = useState("");
  const [targetCity, setTargetCity] = useState("");
  const [maxIncomeBracket, setMaxIncomeBracket] = useState("");

  const router = useRouter();

  const fetchScholarships = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/scholarships");
      if (res.status === 403) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (data.scholarships) {
        setScholarships(data.scholarships);
      }
    } catch {
      setError("Failed to load scholarships");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScholarships();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle("");
    setProvider("");
    setDescription("");
    setAwardAmount("");
    setDeadlineDate("");
    setApplicationLink("");
    setStatus("DRAFT");
    setMinGwa("");
    setTargetUniversity("");
    setTargetProgram("");
    setTargetCity("");
    setMaxIncomeBracket("");
    setShowModal(true);
  };

  const openEditModal = (s: Scholarship) => {
    setEditingId(s.id);
    setTitle(s.title);
    setProvider(s.provider);
    setDescription(s.description);
    setAwardAmount(s.awardAmount || "");
    setDeadlineDate(s.deadlineDate ? s.deadlineDate.slice(0, 10) : "");
    setApplicationLink(s.applicationLink);
    setStatus(s.status);
    setMinGwa(s.criteria?.minGwa ? String(s.criteria.minGwa) : "");
    setTargetUniversity(s.criteria?.targetUniversity || "");
    setTargetProgram(s.criteria?.targetProgram || "");
    setTargetCity(s.criteria?.targetCity || "");
    setMaxIncomeBracket(s.criteria?.maxIncomeBracket || "");
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title,
      provider,
      description,
      awardAmount,
      deadlineDate: deadlineDate || null,
      applicationLink,
      status,
      criteria: {
        minGwa: minGwa || null,
        targetUniversity: targetUniversity || null,
        targetProgram: targetProgram || null,
        targetCity: targetCity || null,
        maxIncomeBracket: maxIncomeBracket || null,
      },
    };

    try {
      const url = editingId ? `/api/scholarships/${editingId}` : "/api/scholarships";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save scholarship");
      }

      setShowModal(false);
      fetchScholarships();
    } catch (err: unknown) {
      if (err instanceof Error) {
        alert(err.message);
      }
    }
  };

  const toggleStatus = async (s: Scholarship) => {
    const nextStatus = s.status === "DRAFT" ? "PUBLISHED" : "DRAFT";
    try {
      const res = await fetch(`/api/scholarships/${s.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        fetchScholarships();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this scholarship?")) return;
    try {
      const res = await fetch(`/api/scholarships/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchScholarships();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Scholarship Management (Admin)
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Create, configure criteria, review drafts, and publish scholarship listings.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition"
        >
          + Add Scholarship
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-gray-500 text-sm">Loading scholarships...</div>
      ) : scholarships.length === 0 ? (
        <div className="text-center py-16 bg-white border border-gray-200 rounded-xl">
          <p className="text-gray-500 text-base">No scholarships created yet.</p>
          <button
            onClick={openCreateModal}
            className="mt-4 text-blue-600 font-semibold hover:underline text-sm"
          >
            Create the first scholarship listing
          </button>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3.5 text-left font-semibold text-gray-700">Title / Provider</th>
                <th className="px-6 py-3.5 text-left font-semibold text-gray-700">Award</th>
                <th className="px-6 py-3.5 text-left font-semibold text-gray-700">Deadline</th>
                <th className="px-6 py-3.5 text-left font-semibold text-gray-700">Matching Criteria</th>
                <th className="px-6 py-3.5 text-left font-semibold text-gray-700">Status</th>
                <th className="px-6 py-3.5 text-right font-semibold text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {scholarships.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50 transition">
                  <td className="px-6 py-4">
                    <div className="font-semibold text-gray-900">{s.title}</div>
                    <div className="text-xs text-gray-500">{s.provider}</div>
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {s.awardAmount || "Not specified"}
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {s.deadlineDate ? new Date(s.deadlineDate).toLocaleDateString() : "Rolling"}
                  </td>
                  <td className="px-6 py-4">
                    {s.criteria ? (
                      <div className="text-xs text-gray-600 space-y-0.5">
                        {s.criteria.minGwa && <div>Min GWA: {s.criteria.minGwa}</div>}
                        {s.criteria.targetUniversity && <div>Uni: {s.criteria.targetUniversity}</div>}
                        {s.criteria.targetProgram && <div>Prog: {s.criteria.targetProgram}</div>}
                        {s.criteria.targetCity && <div>City: {s.criteria.targetCity}</div>}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">None</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => toggleStatus(s)}
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition ${
                        s.status === "PUBLISHED"
                          ? "bg-green-100 text-green-800 hover:bg-green-200"
                          : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                      }`}
                      title="Click to toggle status"
                    >
                      {s.status}
                    </button>
                  </td>
                  <td className="px-6 py-4 text-right space-x-3">
                    <button
                      onClick={() => openEditModal(s)}
                      className="text-blue-600 hover:text-blue-800 font-medium text-xs"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(s.id)}
                      className="text-red-600 hover:text-red-800 font-medium text-xs"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal for Create/Edit */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-xl my-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {editingId ? "Edit Scholarship" : "Create New Scholarship"}
            </h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. DOST Undergraduate Scholarship"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Provider *
                  </label>
                  <input
                    type="text"
                    required
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    placeholder="e.g. Department of Science and Technology"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Details regarding coverage, allowances, and requirements..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Award Amount (Optional)
                  </label>
                  <input
                    type="text"
                    value={awardAmount}
                    onChange={(e) => setAwardAmount(e.target.value)}
                    placeholder="e.g. ₱40,000 / semester"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Deadline Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Application External Link *
                  </label>
                  <input
                    type="url"
                    required
                    value={applicationLink}
                    onChange={(e) => setApplicationLink(e.target.value)}
                    placeholder="https://example.gov.ph/apply"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Initial Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "DRAFT" | "PUBLISHED")}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="DRAFT">Draft (Hidden from students)</option>
                    <option value="PUBLISHED">Published (Active for matching)</option>
                  </select>
                </div>
              </div>

              {/* Match Criteria Section */}
              <div className="pt-3 border-t border-gray-200">
                <h3 className="text-sm font-semibold text-gray-800 mb-2">
                  Matching Criteria (Optional Filters for Smart Match)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Minimum GWA (e.g. 1.75 or 85)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={minGwa}
                      onChange={(e) => setMinGwa(e.target.value)}
                      placeholder="e.g. 1.75"
                      className="w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Target University
                    </label>
                    <input
                      type="text"
                      value={targetUniversity}
                      onChange={(e) => setTargetUniversity(e.target.value)}
                      placeholder="e.g. UP, UST, or blank for any"
                      className="w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Target Program / Field
                    </label>
                    <input
                      type="text"
                      value={targetProgram}
                      onChange={(e) => setTargetProgram(e.target.value)}
                      placeholder="e.g. Computer Science, Engineering"
                      className="w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Target City
                    </label>
                    <input
                      type="text"
                      value={targetCity}
                      onChange={(e) => setTargetCity(e.target.value)}
                      placeholder="e.g. Manila, Quezon City"
                      className="w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-medium shadow-sm"
                >
                  {editingId ? "Update Scholarship" : "Create Scholarship"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
