"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CheckIcon } from "@/components/OutlineIcons";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const showEmailError = emailTouched && email.trim().length > 0 && !isEmailValid;

  // Inline password checks
  const hasMinLength = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasLetter = /[a-zA-Z]/.test(password);
  const showPasswordHint = passwordTouched || password.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailTouched(true);
    setPasswordTouched(true);
    setError("");

    const cleanUsername = username.trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setError("Username must be 3–24 characters (lowercase letters, numbers, or underscores).");
      return;
    }

    if (!isEmailValid) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username: cleanUsername, email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to register");
      }

      // Hard redirect to flush any client-side cached state and start role onboarding
      window.location.href = "/onboarding/role";
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Registration failed");
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12">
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
            Create your scholar account
          </h1>
          <p className="text-xs sm:text-sm text-[#475569]">
            Unlock personalized Philippine scholarship matching and Scholar Circles.
          </p>
        </div>

        {/* Segmented Log In | Sign Up Pill Toggle */}
        <div
          className="grid grid-cols-2 p-1 rounded-full bg-[#F1F5F9] border border-[#E2E8F0]"
          role="tablist"
          aria-label="Authentication mode"
        >
          <Link
            href="/login"
            role="tab"
            aria-selected="false"
            className="py-2 text-xs font-semibold text-center rounded-full text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            Log In
          </Link>
          <span
            role="tab"
            aria-selected="true"
            className="py-2 text-xs font-bold text-center rounded-full bg-white text-[#0A4DA2] border border-[#E2E8F0] shadow-2xs"
          >
            Sign Up
          </span>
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

        {/* Google Sign-Up */}
        <GoogleSignInButton text="signup_with" onError={(msg) => setError(msg)} />

        <div className="relative">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-[#E2E8F0]" />
          </div>
          <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
            <span className="bg-white px-3 text-[#64748B] font-semibold">
              Or sign up with email
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="register-name"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Full Name <span className="text-[#E8453C]" aria-hidden="true">*</span>
            </label>
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Maria Santos"
              className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
            />
          </div>

          <div>
            <label
              htmlFor="register-username"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Student Username <span className="text-[#E8453C]" aria-hidden="true">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#64748B]">@</span>
              <input
                id="register-username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                minLength={3}
                maxLength={24}
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase())}
                placeholder="maria_santos"
                className="w-full min-h-[44px] pl-8 pr-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
              />
            </div>
            <p className="text-[11px] text-[#64748B] mt-1">
              Unique handle used by fellow students to message you directly.
            </p>
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              Email Address <span className="text-[#E8453C]" aria-hidden="true">*</span>
            </label>
            <input
              id="register-email"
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
              aria-describedby={showEmailError ? "register-email-error" : undefined}
              placeholder="maria@university.edu.ph"
              className={`w-full min-h-[44px] px-4 py-2.5 bg-white border rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none ${
                showEmailError
                  ? "border-[#E8453C] focus:border-[#E8453C]"
                  : "border-[#CBD5E1] focus:border-[#0A4DA2]"
              }`}
            />
            {showEmailError && (
              <p id="register-email-error" className="text-[11px] font-medium text-[#B91C1C] mt-1">
                Please enter a valid email address.
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="register-password"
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
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setPasswordTouched(true)}
              aria-describedby="password-requirements"
              placeholder="At least 8 characters recommended"
              className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-sm text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0A4DA2]"
            />

            {/* Inline Password Validation Checklist */}
            <ul
              id="password-requirements"
              aria-live="polite"
              className={`mt-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 text-[11px] ${
                showPasswordHint ? "opacity-100" : "opacity-85"
              }`}
            >
              <li
                className={`flex items-center gap-2 font-medium ${
                  hasMinLength ? "text-[#15803D]" : "text-[#64748B]"
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 ${
                    hasMinLength
                      ? "bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]"
                      : "bg-white border-[#CBD5E1] text-transparent"
                  }`}
                >
                  <CheckIcon className="w-2.5 h-2.5 text-current" />
                </span>
                <span>At least 8 characters (minimum 6 required)</span>
              </li>
              <li
                className={`flex items-center gap-2 font-medium ${
                  hasLetter && hasNumber ? "text-[#15803D]" : "text-[#64748B]"
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 ${
                    hasLetter && hasNumber
                      ? "bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]"
                      : "bg-white border-[#CBD5E1] text-transparent"
                  }`}
                >
                  <CheckIcon className="w-2.5 h-2.5 text-current" />
                </span>
                <span>Includes both a letter and a number</span>
              </li>
            </ul>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] px-5 py-2.5 bg-[#0A4DA2] hover:bg-[#083D82] disabled:opacity-50 text-white font-semibold text-sm rounded-full transition-colors cursor-pointer mt-2"
          >
            {loading ? "Creating Account..." : "Create Scholar Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
