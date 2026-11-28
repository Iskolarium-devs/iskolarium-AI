"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Scholarship {
  id: string;
  title: string;
  provider: string;
  description: string;
  awardAmount: string | null;
  deadlineDate: string | null;
  applicationLink: string;
  status: string;
  criteria: any | null;
  author: any;
}

export default function ProviderScholarshipsPage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const fetchScholarships = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/provider/scholarships");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.status === 403) {
        setError("Provider or Admin privileges required.");
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setScholarships(data.scholarships ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load your scholarships");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScholarships();
  }, [router]);

  if (loading) {
    return (
      <div className="text-center py-20 text-gray-500 text-sm">Loading your scholarships...</div>
    );
  }

  if (!scholarships || scholarships.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">My Scholarships</h1>
            <p className="text-sm text-gray-500 mt-1">
              List your organization's published and draft scholarships.
            </p>
          </div>
          <Link
            href="/admin/scholarships"
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm"
          >
            Manage Scholarships
          </Link>
        </div>
        <div className="text-center py-16 bg-white border border-gray-200 rounded-xl shadow-sm">
          <span className="text-4xl">🎓</span>
          <p className="text-gray-700 font-semibold mt-3 text-base">No scholarships yet.</p>
          <p className="text-xs text-gray-400 mt-1 max-w-md mx-auto">
            Publish scholarships from the admin dashboard to start listing them here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">My Scholarships</h1>
          <p className="text-sm text-gray-500 mt-1">
            List your organization's published and draft scholarships.
          </p>
        </div>
        <Link
          href="/admin/scholarships"
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm"
        >
          Manage Scholarships
        </Link>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                Title
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                Award Amount
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                Deadline
              </th>
              <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {scholarships.map((s) => (
              <tr key={s.id} className="hover:bg-gray-50 transition">
                <td className="px-6 py-4">
                  <div className="font-semibold text-gray-900">{s.title}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{s.provider}</div>
                </td>
                <td className="px-6 py-4 text-gray-600">
                  {s.awardAmount || "Not specified"}
                </td>
                <td className="px-6 py-4 text-gray-600">
                  {s.deadlineDate ? (
                    <span>
                      {new Date(s.deadlineDate).toLocaleDateString()}
                    </span>
                  ) : (
                    "Rolling"
                  )}
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      s.status === "PUBLISHED"
                        ? "bg-green-100 text-green-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-right space-x-3">
                  <a
                    href={s.applicationLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Apply ↗
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}