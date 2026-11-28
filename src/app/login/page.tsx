"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const showEmailError = emailTouched && email.trim().length > 0 && !isEmailValid;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailTouched(true);
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to log in");
      }

      if (data.user.role === "ADMIN") {
        window.location.href = "/admin";
      } else if (!data.user.hasSelectedRole) {
        window.location.href = "/onboarding/role";
      } else if (data.user.role === "PROVIDER") {
        window.location.href = "/provider";
      } else {
        window.location.href = "/dashboard";
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Login failed");
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-[440px] surface-card p-6 sm:p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-11 h-11 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center mx-auto p-1.5">
            <Image
              src="/logo.png"
              alt="Iskolarium Logo"
              width={28}
              height={28}
              className="object-contain w-7 h-7"
            />
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Welcome back to Iskolarium
          </h1>
          <p className="text-xs sm:text-sm text-[#475569]">
            Sign in to view your ranked scholarship matches and Scholar Circles.
          </p>
        </div>

        {/* Segmented Log In | Sign Up Pill Toggle */}
        <div
          className="grid grid-cols-2 p-1 rounded-full bg-[#F1F5F9] border border-[#E2E8F0]"
          role="tablist"
          aria-label="Authentication mode"
        >
          <span
            role="tab"
            aria-selected="true"
            className="py-2 text-xs font-bold text-center rounded-full bg-white text-[#0A4DA2] border border-[#E2E8F0] shadow-2xs"
          >
            Log In
          </span>
          <Link
            href="/register"
            role="tab"
            aria-selected="false"
            className="py-2 text-xs font-semibold text-center rounded-full text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            Sign Up
          </Link>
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

        {/* Google Sign-In */}
        <GoogleSignInButton text="signin_with" onError={(msg) => setError(msg)} />

        <div className="relative">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-[#E2E8F0]" />
          </div>
          <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
            <span className="bg-white px-3 text-[#64748B] font-semibold">
              Or continue with email
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Email Address <span className="text-[#E8453C]" aria-hidden="true">*</span>
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setEmailTouched(true)}
              aria-invalid={showEmailError}
              aria-describedby={showEmailError ? "login-email-error" : undefined}
              placeholder="scholar@university.edu.ph"
              className={`w-full min-h-[44px] px-4 py-2.5 bg-white border rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none ${
                showEmailError
                  ? "border-[#E8453C] focus:border-[#E8453C]"
                  : "border-[#CBD5E1] focus:border-[#0A4DA2]"
              }`}
            />
            {showEmailError && (
              <p id="login-email-error" className="text-[11px] font-medium text-[#B91C1C] mt-1">
                Please enter a valid email address.
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Password <span className="text-[#E8453C]" aria-hidden="true">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-[11px] font-semibold text-[#0A4DA2] hover:underline cursor-pointer"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] px-5 py-2.5 bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-50 text-white font-semibold text-sm rounded-full transition-colors cursor-pointer mt-2"
          >
            {loading ? "Signing In..." : "Sign In to Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
