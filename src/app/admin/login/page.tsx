"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheckIcon } from "@/components/OutlineIcons";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to authenticate administrator");
      }

      router.push("/admin");
      router.refresh();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Admin authentication failed");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-[440px] surface-card p-6 sm:p-8 space-y-6">
        <div className="text-center pb-5 border-b border-[#E2E8F0] space-y-2">
          <div className="w-11 h-11 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center mx-auto text-[#0A4DA2]">
            <ShieldCheckIcon className="w-5 h-5 text-current" />
          </div>
          <span className="inline-block text-[10px] text-[#E8453C] bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
            Restricted Staff Access
          </span>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Admin Console
          </h1>
          <p className="text-xs sm:text-sm text-[#475569]">
            Administrator credentials required for triage queue and operations access.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-xl text-xs font-semibold"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-login-email"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Admin Account Email <span className="text-[#E8453C]" aria-hidden="true">*</span>
            </label>
            <input
              id="admin-login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@skolarium.edu"
              className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-login-password"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Admin Password <span className="text-[#E8453C]" aria-hidden="true">*</span>
            </label>
            <input
              id="admin-login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter administrator password"
              className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] px-5 py-2.5 bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-50 text-white font-semibold text-sm rounded-full transition-colors cursor-pointer mt-2"
          >
            {loading ? "Authenticating..." : "Authorize Admin Session"}
          </button>
        </form>

        <div className="pt-4 border-t border-[#E2E8F0] text-center text-xs text-[#64748B]">
          Restricted route. Student accounts cannot authenticate here.
        </div>
      </div>
    </div>
  );
}
