"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface ProviderOverview {
  totalScholarships: number;
  publishedScholarships: number;
  draftScholarships: number;
  organizationName: string | null;
  verificationStatus: string | null;
  providerTier: string | null;
  campaignCredits: number | null;
}

export default function ProviderPage() {
  const [stats, setStats] = useState<ProviderOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/provider");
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
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load provider overview");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [router]);

  if (loading) {
    return (
      <div className="text-center py-20 text-gray-500 text-sm">Loading provider portal...</div>
    );
  }

  if (!stats) {
    return (
      <div className="text-center py-20 text-gray-500 text-sm">
        {error ? error : "Unable to load provider overview."}
      </div>
    );
  }

  const tierLabels: Record<string, string> = {
    BASIC: "Verified Basic",
    CAMPAIGN_CREDITS: "Campaign Credits",
    ANNUAL_PARTNER: "Annual Partner",
    NONE: "No Tier",
  };

  const statusLabels: Record<string, string> = {
    NONE: "Unsubmitted",
    PENDING: "Pending Review",
    VERIFIED: "Verified",
    REJECTED: "Rejected",
  };

  const verificationColor: Record<string, string> = {
    VERIFIED: "bg-emerald-100 text-emerald-800",
    PENDING: "bg-amber-100 text-amber-800",
    NONE: "bg-slate-100 text-slate-600",
    REJECTED: "bg-red-100 text-red-800",
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Provider Portal</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your organization's scholarship campaigns and track applications.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/profile"
            className="text-sm font-medium text-blue-600 hover:text-blue-700 underline underline-offset-2"
          >
            Organization Profile →
          </Link>
        </div>
      </div>

      {/* Organization header card */}
      {stats.organizationName && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 mb-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${verificationColor[stats.verificationStatus ?? "NONE"] || verificationColor["NONE"]}`}>
                {stats.verificationStatus === "VERIFIED"
                  ? "✓ Verified"
                  : stats.verificationStatus === "PENDING"
                  ? "⚠ Pending Review"
                  : stats.verificationStatus === "REJECTED"
                  ? "✗ Rejected"
                  : "Unsubmitted"}
              </div>
              <h2 className="mt-2 text-lg font-semibold text-gray-900">
                {stats.organizationName}
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {tierLabels[stats.providerTier ?? "BASIC"]} · {statusLabels[stats.verificationStatus ?? "NONE"]}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">
            Total Scholarships
          </div>
          <div className="text-3xl font-extrabold text-gray-900 mt-2 font-tabular-nums">
            {stats.totalScholarships ?? 0}
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <div className="text-xs font-medium text-blue-400 uppercase tracking-wider">
            Published
          </div>
          <div className="text-3xl font-extrabold text-blue-600 mt-2 font-tabular-nums">
            {stats.publishedScholarships ?? 0}
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <div className="text-xs font-medium text-amber-400 uppercase tracking-wider">
            Drafts
          </div>
          <div className="text-3xl font-extrabold text-amber-600 mt-2 font-tabular-nums">
            {stats.draftScholarships ?? 0}
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <div className="text-xs font-medium text-emerald-400 uppercase tracking-wider">
            Campaign Credits
          </div>
          <div className="text-3xl font-extrabold text-emerald-600 mt-2 font-tabular-nums">
            {stats.campaignCredits ?? 0}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <Link
          href="/provider/scholarships"
          className="inline-flex items-center justify-center px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm shadow-sm transition"
        >
          My Scholarships
        </Link>
        <Link
          href="/register"
          className="inline-flex items-center justify-center px-6 py-2.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
        >
          New Organization Account
        </Link>
      </div>
    </div>
  );
}