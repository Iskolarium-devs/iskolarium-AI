"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  StudentIcon,
  CheckIcon,
  ShieldCheckIcon,
  GraduationCapIcon,
} from "@/components/OutlineIcons";

interface StudentProfileClientProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export function StudentProfileClient({ user }: StudentProfileClientProps) {
  const [gwa, setGwa] = useState("");
  const [university, setUniversity] = useState("");
  const [program, setProgram] = useState("");
  const [city, setCity] = useState("");
  const [incomeBracket, setIncomeBracket] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [gwaTouched, setGwaTouched] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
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

  const parsedGwa = gwa.trim() === "" ? null : Number(gwa);
  const isGwaInvalid =
    gwaTouched &&
    gwa.trim() !== "" &&
    (Number.isNaN(parsedGwa) || parsedGwa! < 1.0 || (parsedGwa! > 5.0 && parsedGwa! < 60) || parsedGwa! > 100);

  const completedFieldsCount = [gwa, university, program, city, incomeBracket].filter(
    (v) => v.trim().length > 0
  ).length;
  const completionPct = Math.round((completedFieldsCount / 5) * 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGwaTouched(true);
    setMessage(null);

    if (isGwaInvalid) {
      setMessage({
        text: "Please enter a valid GWA on the 1.00–5.00 scale (or 60–100 percentage).",
        type: "error",
      });
      return;
    }

    setSaving(true);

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

      if (!res.ok) {
        throw new Error("Failed to save profile");
      }

      setRedirecting(true);
      setMessage({
        text: "Profile saved. Recalculating your predictive scholarship scores...",
        type: "success",
      });
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1250);
    } catch (err: unknown) {
      setMessage({
        text: err instanceof Error ? err.message : "Error saving profile",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="surface-card p-8 space-y-5">
          <div className="h-6 w-40 bg-[#F1F5F9] rounded-full animate-pulse" />
          <div className="h-8 w-3/4 bg-[#F1F5F9] rounded-xl animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <div className="h-12 bg-[#F1F5F9] rounded-xl animate-pulse" />
            <div className="h-12 bg-[#F1F5F9] rounded-xl animate-pulse" />
          </div>
          <div className="h-12 bg-[#F1F5F9] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (redirecting) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="surface-card p-8 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#DCFCE7] border-2 border-[#86EFAC] text-[#15803D] flex items-center justify-center animate-profile-pop">
            <CheckIcon className="w-8 h-8 text-current" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#15803D]">
              Scoring Calibrated
            </span>
            <h1 className="text-2xl font-bold text-[#0F172A]">
              Profile Saved!
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] max-w-sm mx-auto leading-relaxed">
              Your Match % scores have been updated. Taking you back to your personalized scholarship feed...
            </p>
          </div>
          <div className="max-w-xs mx-auto pt-1">
            <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
              <div className="h-full bg-[#0A4DA2] rounded-full animate-profile-progress" />
            </div>
          </div>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-bold transition-colors"
            >
              <span>Go to Feed Now →</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="surface-card p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E2E8F0] pb-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold">
              <StudentIcon className="w-3.5 h-3.5 text-[#0A4DA2]" />
              <span>Academic Onboarding</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-current" />
              <span>Scoring Active</span>
            </span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-[28px] font-bold text-[#0F172A] tracking-tight">
              Student Eligibility Profile
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-1 leading-relaxed">
              Calibrates your Hybrid Scoring feed (60% GWA proximity + 40% income alignment + residency &amp; major gates).
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[#64748B] font-medium">Scholar: </span>
                <strong className="text-[#0F172A] font-bold">{user.name}</strong>
                <span className="text-[#64748B] ml-1">({user.email})</span>
              </div>
              <span className="font-bold text-[#0A4DA2] tabular-nums-strict">
                {completedFieldsCount}/5 criteria set ({completionPct}%)
              </span>
            </div>
            <div
              className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={completionPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Profile completion"
            >
              <div
                className="h-full bg-[#0A4DA2] rounded-full transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </div>

        {message && (
          <div
            role="status"
            aria-live="polite"
            className={`p-3.5 rounded-xl text-xs sm:text-sm border flex items-center gap-2.5 font-semibold ${
              message.type === "success"
                ? "bg-[#DCFCE7] border-[#86EFAC] text-[#166534]"
                : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
            }`}
          >
            {message.type === "success" ? (
              <CheckIcon className="w-4 h-4 text-[#15803D] shrink-0" />
            ) : (
              <span className="font-bold text-[#B91C1C]" aria-hidden="true">!</span>
            )}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="input-gwa" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                General Weighted Average (GWA)
              </label>
              <input
                id="input-gwa"
                name="gwa"
                type="number"
                inputMode="decimal"
                step="0.01"
                value={gwa}
                onChange={(e) => setGwa(e.target.value)}
                onBlur={() => setGwaTouched(true)}
                aria-invalid={isGwaInvalid}
                aria-describedby="gwa-helper"
                placeholder="1.75"
                className={`w-full min-h-[44px] px-4 py-2.5 bg-white border rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none tabular-nums-strict ${
                  isGwaInvalid
                    ? "border-[#E8453C] focus:border-[#E8453C]"
                    : "border-[#CBD5E1] focus:border-[#0A4DA2]"
                }`}
              />
              <p
                id="gwa-helper"
                className={`text-[11px] mt-1 ${
                  isGwaInvalid ? "text-[#B91C1C] font-semibold" : "text-[#64748B]"
                }`}
              >
                {isGwaInvalid
                  ? "Enter 1.00–5.00 (1.00 = highest) or 60–100%."
                  : "Philippine 1.00–5.00 scale (or 60–100%)."}
              </p>
            </div>

            <div>
              <label htmlFor="select-income" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Household Income Bracket
              </label>
              <select
                id="select-income"
                name="incomeBracket"
                value={incomeBracket}
                onChange={(e) => setIncomeBracket(e.target.value)}
                aria-describedby="income-helper"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2] cursor-pointer"
              >
                <option value="">Select income tier</option>
                <option value="LOW">LOW — Below ₱250,000 / year</option>
                <option value="LOWER_MIDDLE">LOWER MIDDLE — ₱250k to ₱500k</option>
                <option value="MIDDLE">MIDDLE — ₱500k to ₱1M</option>
                <option value="HIGH">HIGH — Above ₱1,000,000 / year</option>
              </select>
              <p id="income-helper" className="text-[11px] text-[#64748B] mt-1">
                Drives 40% weight for need-based grants.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="input-university" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                School / University
              </label>
              <input
                id="input-university"
                name="university"
                type="text"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                placeholder="e.g. BatStateU, PUP Manila"
                className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
              />
            </div>

            <div>
              <label htmlFor="input-program" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Degree Major / Program
              </label>
              <input
                id="input-program"
                name="program"
                type="text"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                placeholder="e.g. BS Computer Science"
                className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="input-city" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Residency (City / Municipality / Province)
            </label>
            <input
              id="input-city"
              name="city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-describedby="residency-helper"
              placeholder="e.g. Batangas City, Quezon City, Manila"
              className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
            />
            <p id="residency-helper" className="text-[11px] text-[#64748B] mt-1">
              Checked against LGU and regional scholarship gatekeepers.
            </p>
          </div>

          <div className="pt-5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-[#E2E8F0]">
            <Link
              href="/"
              className="min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#475569] bg-white hover:bg-[#F8FAFC] hover:text-[#0F172A] border border-[#CBD5E1] rounded-full flex items-center justify-center transition-colors"
            >
              Back to Feed
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 py-2.5 bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-50 text-white font-semibold text-xs sm:text-sm rounded-full transition-colors flex items-center justify-center cursor-pointer"
            >
              {saving ? "Recalculating Matches..." : "Save Profile & Update Feed"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ProviderProfileData {
  organizationName?: string | null;
  organizationType?: string | null;
  officialWebsiteUrl?: string | null;
  verificationProofUrl?: string | null;
  verificationStatus?: string;
}

interface ProviderProfileClientProps {
  user: ProviderProfileData & {
    id: string;
    name: string;
    email: string;
    role: string;
    providerTier?: string;
    annualExpiresAt?: string | Date | null;
    campaignCredits?: number;
    providerProfile?: ProviderProfileData | null;
  };
}

export function ProviderProfileClient({ user }: ProviderProfileClientProps) {
  const initialProfile = user.providerProfile ?? user;
  const [orgName, setOrgName] = useState(initialProfile.organizationName || "");
  const [orgType, setOrgType] = useState(initialProfile.organizationType || "");
  const [officialWebsite, setOfficialWebsite] = useState(initialProfile.officialWebsiteUrl || "");
  const [verificationProof, setVerificationProof] = useState(initialProfile.verificationProofUrl || "");
  const [verificationStatus, setVerificationStatus] = useState(initialProfile.verificationStatus || "NONE");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    fetch("/api/provider/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const p = data?.profile ?? data?.providerProfile ?? data;
        if (!p) return;
        if (p.organizationName !== undefined) setOrgName(p.organizationName || "");
        if (p.organizationType !== undefined) setOrgType(p.organizationType || "");
        if (p.officialWebsiteUrl !== undefined) setOfficialWebsite(p.officialWebsiteUrl || "");
        if (p.verificationProofUrl !== undefined) setVerificationProof(p.verificationProofUrl || "");
        if (p.verificationStatus) setVerificationStatus(p.verificationStatus);
      })
      .catch(() => {});
  }, []);

  const orgTypes = [
    { value: "GovernmentLGU", label: "Government / LGU" },
    { value: "UniversitySchool", label: "University / School" },
    { value: "CorporateCSRFoundation", label: "Corporate CSR / Foundation" },
    { value: "NGO", label: "NGO / Non-Profit" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setLoading(true);

    try {
      const res = await fetch("/api/provider/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName: orgName || null,
          organizationType: orgType || null,
          officialWebsiteUrl: officialWebsite || null,
          verificationProofUrl: verificationProof || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to save profile");

      if (data?.profile?.verificationStatus) {
        setVerificationStatus(data.profile.verificationStatus);
      }
      setMessage({ text: "Organization profile updated successfully.", type: "success" });
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : "Error saving profile", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const isVerified = verificationStatus === "VERIFIED";
  const isPending = verificationStatus === "PENDING";
  const isRejected = verificationStatus === "REJECTED";

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="surface-card p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E2E8F0] pb-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold">
              <GraduationCapIcon className="w-3.5 h-3.5 text-[#0A4DA2]" />
              <span>Organization Profile</span>
            </span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-[28px] font-bold text-[#0F172A] tracking-tight">
              Organization &amp; Verification Profile
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-1 leading-relaxed">
              Manage your scholarship organization details and verification status.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#64748B]">Verification Status:</span>
              {isVerified && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                  <ShieldCheckIcon className="w-3.5 h-3.5 text-current" />
                  Verified Organization
                </span>
              )}
              {isPending && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#FEF9C3] text-[#854D0E] border border-[#FDE047]">
                  Verification Pending Admin Review
                </span>
              )}
              {isRejected && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                  Verification Declined — Update &amp; Resubmit
                </span>
              )}
              {!isVerified && !isPending && !isRejected && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                  Not Started
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0]">
              <span className="text-xs font-semibold text-[#64748B]">Provider Tier:</span>
              {user.providerTier === "ANNUAL" && user.annualExpiresAt && new Date(user.annualExpiresAt) > new Date() ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                  Annual Partner
                </span>
              ) : (user.campaignCredits ?? 0) > 0 ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] tabular-nums-strict">
                  Campaign Credits: {user.campaignCredits ?? 0}
                </span>
              ) : isVerified ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                  Verified Basic
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                  Unverified
                </span>
              )}
            </div>
          </div>
        </div>

        {message && (
          <div
            role="status"
            aria-live="polite"
            className={`p-3.5 rounded-xl text-xs sm:text-sm border flex items-center gap-2.5 font-semibold ${
              message.type === "success"
                ? "bg-[#DCFCE7] border-[#86EFAC] text-[#166534]"
                : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
            }`}
          >
            {message.type === "success" ? (
              <CheckIcon className="w-4 h-4 text-[#15803D] shrink-0" />
            ) : (
              <span className="font-bold text-[#B91C1C]" aria-hidden="true">!</span>
            )}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="input-org-name" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Organization Name <span className="text-[#E8453C]">*</span>
            </label>
            <input
              id="input-org-name"
              name="organizationName"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="e.g. Commission on Higher Education"
              className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
              required
            />
          </div>

          <div>
            <label htmlFor="select-org-type" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Organization Type <span className="text-[#E8453C]">*</span>
            </label>
            <select
              id="select-org-type"
              name="organizationType"
              value={orgType}
              onChange={(e) => setOrgType(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] focus:outline-none focus:border-[#0A4DA2] cursor-pointer"
              required
            >
              <option value="">Select organization type</option>
              {orgTypes.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="input-official-website" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Official Website
            </label>
            <input
              id="input-official-website"
              name="officialWebsiteUrl"
              type="url"
              value={officialWebsite}
              onChange={(e) => setOfficialWebsite(e.target.value)}
              placeholder="https://ched.gov.ph"
              className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
            />
            <p className="text-[11px] text-[#64748B] mt-1">Public-facing website for scholars to learn more.</p>
          </div>

          <div>
            <label htmlFor="input-verification-proof" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Verification Proof URL
            </label>
            <input
              id="input-verification-proof"
              name="verificationProofUrl"
              type="url"
              value={verificationProof}
              onChange={(e) => setVerificationProof(e.target.value)}
              placeholder="https://drive.google.com/... (SEC registration, business permit, etc.)"
              className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
            />
            <p className="text-[11px] text-[#64748B] mt-1">
              Link to accreditation document (Google Drive, Dropbox, etc.). Admins review this for verification.
            </p>
          </div>

          <div className="pt-5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-[#E2E8F0]">
            <Link
              href="/provider"
              className="min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#475569] bg-white hover:bg-[#F8FAFC] hover:text-[#0F172A] border border-[#CBD5E1] rounded-full flex items-center justify-center transition-colors"
            >
              Back to Provider Portal
            </Link>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] px-6 py-2.5 bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-50 text-white font-semibold text-xs sm:text-sm rounded-full transition-colors flex items-center justify-center cursor-pointer"
            >
              {loading ? "Saving..." : "Save Organization Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AdminProfileClientProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    createdAt?: string | Date;
  };
}

export function AdminProfileClient({ user }: AdminProfileClientProps) {
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="surface-card p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E2E8F0] pb-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-[#0A4DA2]" />
              <span>Administrator Account</span>
            </span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-[28px] font-bold text-[#0F172A] tracking-tight">
              Administrator Account Summary
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-1 leading-relaxed">
              Platform administration credentials and access overview.
            </p>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex justify-between">
                <span className="text-xs font-medium text-[#64748B]">Name</span>
                <span className="font-semibold text-[#0F172A]">{user.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs font-medium text-[#64748B]">Email</span>
                <span className="font-semibold text-[#0F172A]">{user.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs font-medium text-[#64748B]">Role</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]">
                  ADMIN
                </span>
              </div>
              {user.createdAt && (
                <div className="flex justify-between">
                  <span className="text-xs font-medium text-[#64748B]">Account Created</span>
                  <span className="font-semibold text-[#0F172A]">{new Date(user.createdAt).toLocaleDateString()}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pt-5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-[#E2E8F0]">
          <Link
            href="/admin"
            className="min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#0A4DA2] bg-[#EFF6FF] hover:bg-[#DBEAFE] hover:text-[#083D82] border border-[#BFDBFE] rounded-full flex items-center justify-center transition-colors"
          >
            Back to Admin Console
          </Link>
        </div>
      </div>
    </div>
  );
}
