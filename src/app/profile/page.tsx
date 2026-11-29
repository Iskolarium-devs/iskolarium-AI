"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StudentIcon, CheckIcon, ShieldCheckIcon } from "@/components/OutlineIcons";

export default function ProfilePage() {
  const [gwa, setGwa] = useState("");
  const [university, setUniversity] = useState("");
  const [program, setProgram] = useState("");
  const [city, setCity] = useState("");
  const [incomeBracket, setIncomeBracket] = useState("");
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
        if (data.user) {
          setUserName(data.user.name);
          setUserEmail(data.user.email);
        }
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

  // Client-side GWA format helper check (supports 1.00-5.00 or 60-100% percentage)
  const parsedGwa = gwa.trim() === "" ? null : Number(gwa);
  const isGwaInvalid =
    gwaTouched &&
    gwa.trim() !== "" &&
    (Number.isNaN(parsedGwa) || (parsedGwa! < 1.0 || (parsedGwa! > 5.0 && parsedGwa! < 60) || parsedGwa! > 100));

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

      setMessage({
        text: "Profile saved. Your predictive scholarship scores have been recalculated.",
        type: "success",
      });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setMessage({ text: err.message, type: "error" });
      } else {
        setMessage({ text: "Error saving profile", type: "error" });
      }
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

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="surface-card p-6 sm:p-8 space-y-6">
        {/* Header & Readiness Progress */}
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

          {/* Account Pill + Profile Readiness Meter */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[#64748B] font-medium">Scholar: </span>
                <strong className="text-[#0F172A] font-bold">{userName}</strong>
                <span className="text-[#64748B] ml-1">({userEmail})</span>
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
          {/* GWA & Income Bracket */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="input-gwa"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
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
              <label
                htmlFor="select-income"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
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

          {/* School & Degree Major */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="input-university"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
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
              <label
                htmlFor="input-program"
                className="block text-xs font-semibold text-[#0F172A] mb-1.5"
              >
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

          {/* Residency */}
          <div>
            <label
              htmlFor="input-city"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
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

          {/* Form Actions */}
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
