"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface OrgProfile {
  organizationName: string | null;
  organizationType: string | null;
  officialWebsiteUrl: string | null;
  verificationProofUrl: string | null;
  verificationStatus: string | null;
  providerTier: string | null;
  campaignCredits: number | null;
}

interface StudentProfileData {
  gwa: number | null;
  university: string | null;
  program: string | null;
  city: string | null;
  incomeBracket: string | null;
}

export default function ProfilePage() {
  const [user, setUser] = useState<{ name: string | null; email: string | null; role: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Student fields
  const [gwa, setGwa] = useState("");
  const [university, setUniversity] = useState("");
  const [program, setProgram] = useState("");
  const [city, setCity] = useState("");
  const [incomeBracket, setIncomeBracket] = useState("");

  // Provider fields
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState("");
  const [orgWebsite, setOrgWebsite] = useState("");
  const [orgProofUrl, setOrgProofUrl] = useState("");
  const [orgProfile, setOrgProfile] = useState<OrgProfile | null>(null);

  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.user) {
          router.push("/login");
          return;
        }
        setUser({ name: data.user.name, email: data.user.email, role: data.user.role });

        // Fetch student profile if applicable
        return fetch("/api/profile");
      })
      .then(async (res) => {
        if (!res) return;
        if (res.status === 401) return;
        const data = await res.json();
        if (data.profile) {
          setGwa(data.profile.gwa != null ? String(data.profile.gwa) : "");
          setUniversity(data.profile.university || "");
          setProgram(data.profile.program || "");
          setCity(data.profile.city || "");
          setIncomeBracket(data.profile.incomeBracket || "");
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  // ---- Student profile ----
  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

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

      setMessage({ text: "Profile updated successfully!", type: "success" });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Error saving profile",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  // ---- Provider profile ----
  const loadProviderProfile = async () => {
    const res = await fetch("/api/provider/profile");
    if (res.ok) {
      const data = await res.json();
      setOrgProfile(data.profile ?? null);
      if (data.profile) {
        setOrgName(data.profile.organizationName || "");
        setOrgType(data.profile.organizationType || "");
        setOrgWebsite(data.profile.officialWebsiteUrl || "");
        setOrgProofUrl(data.profile.verificationProofUrl || "");
      }
    }
  };

  const handleProviderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/provider/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName: orgName,
          organizationType: orgType,
          officialWebsiteUrl: orgWebsite || null,
          verificationProofUrl: orgProofUrl || null,
        }),
      });

      if (!res.ok) throw new Error("Failed to save provider profile");

      setOrgProfile(await (async () => {
        const d = await res.json();
        return d.profile;
      })());

      setMessage({
        text: "Organization profile saved successfully!",
        type: "success",
      });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Error saving provider profile",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const statusColor: Record<string, string> = {
    VERIFIED: "bg-emerald-100 text-emerald-800",
    PENDING: "bg-amber-100 text-amber-800",
    NONE: "bg-slate-100 text-slate-600",
    REJECTED: "bg-red-100 text-red-800",
  };

  const tierLabel: Record<string, string> = {
    BASIC: "Verified Basic",
    CAMPAIGN_CREDITS: "Campaign Credits",
    ANNUAL_PARTNER: "Annual Partner",
    NONE: "No Tier",
  };

  const orgTypeLabels: Record<string, string> = {
    GovernmentLGU: "Government / LGU",
    UniversitySchool: "University / School",
    CorporateCSRFoundation: "Corporate CSR / Foundation",
    NGO: "NGO",
  };

  if (loading) {
    return <div className="text-center py-20 text-gray-500 text-sm">Loading your profile...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {/* ================= STUDENT VIEW ================= */}
      {user?.role !== "PROVIDER" && (
        <>
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 sm:p-8">
            <div className="border-b border-gray-100 pb-5 mb-6">
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Student Profile</h1>
              <p className="text-sm text-gray-500 mt-1">
                Complete your academic and geographic details to unlock accurate scholarship matches.
              </p>
              <div className="mt-3 flex items-center gap-2 text-xs text-gray-500 bg-gray-50 px-3 py-2 rounded-lg">
                <span>Logged in as:</span>
                <strong className="text-gray-800">{user?.name}</strong>
                <span className="text-gray-400">({user?.email})</span>
              </div>
            </div>

            {message && (
              <div
                className={`mb-6 p-4 rounded-lg text-sm border ${
                  message.type === "success"
                    ? "bg-green-50 border-green-200 text-green-700"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {message.text}
              </div>
            )}

            <form onSubmit={handleStudentSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    General Weighted Average (GWA)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={gwa}
                    onChange={(e) => setGwa(e.target.value)}
                    placeholder="e.g. 1.50 or 90.0"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    Enter your GWA (1.00–5.00 or percentage scale)
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    University / Institution
                  </label>
                  <input
                    type="text"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    placeholder="e.g. University of the Philippines"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Degree Program / Field of Study
                  </label>
                  <input
                    type="text"
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    placeholder="e.g. BS Computer Science"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    City / Municipality of Residence
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Quezon City, Manila"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Annual Household Income Bracket (Optional)
                </label>
                <select
                  value={incomeBracket}
                  onChange={(e) => setIncomeBracket(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select income bracket (optional)</option>
                  <option value="LOW">Below ₱250,000 / year (Low Income)</option>
                  <option value="LOWER_MIDDLE">₱250,000 – ₱500,000 / year (Lower Middle)</option>
                  <option value="MIDDLE">₱500,000 – ₱1,000,000 / year (Middle Income)</option>
                  <option value="HIGH">Above ₱1,000,000 / year (High Income)</option>
                </select>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => router.push("/")}
                  className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
                >
                  ← Back to Scholarships
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm shadow-sm transition disabled:opacity-50"
                >
                  {saving ? "Saving Changes..." : "Save Profile"}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* ================= PROVIDER VIEW ================= */}
      {user?.role === "PROVIDER" && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 sm:p-8">
          <div className="border-b border-gray-100 pb-5 mb-6 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Organization Profile</h1>
              <p className="text-sm text-gray-500 mt-1">
                Manage your organization's identity and verification status.
              </p>
            </div>
            <div className="flex gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${statusColor[orgProfile?.verificationStatus ?? "NONE"] || statusColor["NONE"]}`}
              >
                {orgProfile?.verificationStatus === "VERIFIED"
                  ? "✓ Verified"
                  : orgProfile?.verificationStatus === "PENDING"
                  ? "⚠ Pending Review"
                  : orgProfile?.verificationStatus === "REJECTED"
                  ? "✗ Rejected"
                  : "Unsubmitted"}
              </span>
              <span className="text-sm font-medium text-gray-700 font-tabular-nums">
                {tierLabel[orgProfile?.providerTier ?? "BASIC"] ?? tierLabel["BASIC"]}
              </span>
            </div>
          </div>

          {message && (
            <div
              className={`mb-6 p-4 rounded-lg text-sm border ${
                message.type === "success"
                  ? "bg-green-50 border-green-200 text-green-700"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleProviderSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Organization / Foundation Name *
                </label>
                <input
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g. Department of Science and Technology"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Organization Category
                </label>
                <select
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="NGO">NGO</option>
                  <option value="GovernmentLGU">Government / LGU</option>
                  <option value="UniversitySchool">University / School</option>
                  <option value="CorporateCSRFoundation">Corporate CSR / Foundation</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Official Website or Verified Page URL
                </label>
                <input
                  type="url"
                  value={orgWebsite}
                  onChange={(e) => setOrgWebsite(e.target.value)}
                  placeholder="https://example.gov.ph"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Authorization Proof Link
                </label>
                <input
                  type="url"
                  value={orgProofUrl}
                  onChange={(e) => setOrgProofUrl(e.target.value)}
                  placeholder="Google Drive / SEC / CHED / LGU endorsement link"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Submitting or updating proof links sets status to Pending Admin Review.
                </p>
              </div>
            </div>

            {orgProfile && (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mt-4">
                <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">
                  Current Record
                </h3>
                <dl className="space-y-1 text-sm text-gray-700 font-tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-gray-500">Organization Name</dt>
                    <dd className="font-medium">{orgProfile.organizationName}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-500">Organization Type</dt>
                    <dd className="font-medium">{orgTypeLabels[orgProfile.organizationType ?? ""] ?? orgProfile.organizationType}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-500">Verification Status</dt>
                    <dd className={`font-medium ${statusColor[orgProfile.verificationStatus ?? "NONE"] || statusColor["NONE"]}`}>
                      {orgProfile.verificationStatus}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-500">Provider Tier</dt>
                    <dd className="font-medium">{tierLabel[orgProfile.providerTier ?? "BASIC"] ?? tierLabel["BASIC"]}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-gray-500">Campaign Credits</dt>
                    <dd className="font-medium">{orgProfile.campaignCredits ?? 0}</dd>
                  </div>
                </dl>
              </div>
            )}

            <div className="pt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => router.push("/provider")}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
              >
                Back to Provider Portal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm shadow-sm transition disabled:opacity-50"
              >
                {saving ? "Saving Organization Profile..." : "Save Organization Profile"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}