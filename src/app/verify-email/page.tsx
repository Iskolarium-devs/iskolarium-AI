"use client";

import { useEffect, useState } from "react";

export default function VerifyEmailPage() {
  const [email, setEmail] = useState<string>("");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.user) return;
        setEmail(data.user.email || "");
        if (data.user.emailVerified) {
          window.location.href = "/api/auth/sync-session";
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid verification code.");
      } else {
        setStatus("Gmail verified! Continuing...");
        window.location.href = data.redirectTo || "/onboarding/role";
      }
    } catch {
      setError("Network error while verifying code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError(null);
    setStatus(null);
    setResending(true);
    try {
      const res = await fetch("/api/auth/verify-email", { method: "PUT" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not resend code.");
      } else if (data.alreadyVerified) {
        window.location.href = "/api/auth/sync-session";
      } else {
        setStatus("A new 6-digit code has been sent to your Gmail.");
        setCooldown(30);
      }
    } catch {
      setError("Network error while resending code.");
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#F8FAFC] px-4">
      <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="space-y-1.5">
          <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]">
            Gmail Verification
          </span>
          <h1 className="text-xl font-bold text-[#0F172A]">Check your inbox</h1>
          <p className="text-xs sm:text-sm text-[#64748B]">
            Enter the 6-digit verification code we sent to{" "}
            <strong className="text-[#0F172A] font-semibold">
              {email || "your Gmail address"}
            </strong>
            .
          </p>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className="w-full text-center tracking-[0.5em] text-2xl font-bold py-3 px-4 rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#0A4DA2]"
            required
          />

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          {status && <p className="text-xs font-medium text-emerald-700">{status}</p>}

          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="w-full py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {loading ? "Verifying..." : "Verify Gmail"}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-[#64748B] pt-1 border-t border-[#F1F5F9]">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
            className="font-semibold text-[#0A4DA2] hover:underline cursor-pointer disabled:opacity-50"
          >
            {resending
              ? "Sending..."
              : cooldown > 0
                ? `Resend in ${cooldown}s`
                : "Resend Code"}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            Use another account
          </button>
        </div>
      </div>
    </main>
  );
}
