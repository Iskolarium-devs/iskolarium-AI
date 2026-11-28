"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              width?: number;
              text?: string;
              shape?: "rectangular" | "pill" | "circle" | "square";
            }
          ) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  text?: "signin_with" | "signup_with" | "continue_with";
  onSuccess?: () => void;
  onError?: (msg: string) => void;
}

export function GoogleSignInButton({
  text = "continue_with",
  onSuccess,
  onError,
}: GoogleSignInButtonProps) {
  const router = useRouter();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [showDevModal, setShowDevModal] = useState(false);
  const [devEmail, setDevEmail] = useState("student@gmail.com");
  const [devName, setDevName] = useState("Juan dela Cruz");
  const [devError, setDevError] = useState("");

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  // Load Google Identity Services script if client ID is configured
  useEffect(() => {
    if (!clientId) return;

    if (window.google?.accounts?.id) {
      setScriptLoaded(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => setScriptLoaded(true);
    document.head.appendChild(script);
  }, [clientId]);

  // Handle Google token credential from GIS SDK
  const handleCredentialResponse = async (response: { credential: string }) => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: response.credential }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Google sign-in failed");
      }

      if (onSuccess) {
        onSuccess();
      } else {
        const dest =
          data.user?.role === "ADMIN"
            ? "/admin"
            : !data.user?.hasSelectedRole
              ? "/onboarding/role"
              : data.user?.role === "PROVIDER"
                ? "/provider"
                : "/dashboard";
        window.location.href = dest;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Google sign-in failed";
      if (onError) onError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Render official Google button if client ID is set and script is loaded
  useEffect(() => {
    if (scriptLoaded && clientId && window.google?.accounts?.id && buttonRef.current) {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleCredentialResponse,
      });

      buttonRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: "outline",
        size: "large",
        text,
        shape: "pill",
        width: 360,
      });
    }
  }, [scriptLoaded, clientId, text]);

  // Handle redirect to Google OAuth authorization endpoint
  const handleGoogleRedirect = () => {
    if (clientId) {
      const redirectUri = `${window.location.origin}/api/auth/google/callback`;
      const scope = encodeURIComponent("openid email profile");
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
        clientId
      )}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&response_type=code&scope=${scope}&access_type=offline&prompt=consent`;

      window.location.href = authUrl;
    } else {
      setShowDevModal(true);
    }
  };

  // Submit development test email login
  const handleDevSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDevError("");

    const trimmed = devEmail.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setDevError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userInfo: {
            email: trimmed,
            name: devName.trim() || trimmed.split("@")[0],
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Development login failed");
      }

      setShowDevModal(false);
      if (onSuccess) {
        onSuccess();
      } else {
        const dest =
          data.user?.role === "ADMIN"
            ? "/admin"
            : !data.user?.hasSelectedRole
              ? "/onboarding/role"
              : data.user?.role === "PROVIDER"
                ? "/provider"
                : "/dashboard";
        window.location.href = dest;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Development login failed";
      setDevError(msg);
      if (onError) onError(msg);
    } finally {
      setLoading(false);
    }
  };

  const buttonText =
    text === "signup_with"
      ? "Sign up with Google"
      : text === "signin_with"
      ? "Sign in with Google"
      : "Continue with Google";

  return (
    <div className="w-full">
      {clientId && scriptLoaded ? (
        <div ref={buttonRef} className="flex justify-center min-h-[44px]" />
      ) : (
        <button
          type="button"
          onClick={handleGoogleRedirect}
          disabled={loading}
          className="w-full min-h-[44px] px-4 py-2.5 bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-semibold text-xs sm:text-sm border border-[#CBD5E1] hover:border-[#0F172A] rounded-full transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.15z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.26v3.15C3.25 21.36 7.33 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.26C.46 8.16 0 9.94 0 12s.46 3.84 1.26 5.42l4.02-3.15z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.25 2.64 1.26 6.58l4.02 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
            />
          </svg>
          <span>{loading ? "Connecting..." : buttonText}</span>
        </button>
      )}

      {/* Clean Solid Modal for Development Google Sign-In Fallback */}
      {showDevModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dev-google-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDevModal(false);
          }}
        >
          <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl shadow-lg p-6 space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-[#E2E8F0]">
              <div>
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#92400E] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full border border-[#FDE68A]">
                  Development Mode
                </span>
                <h3 id="dev-google-title" className="text-base font-bold text-[#0F172A] mt-1.5">
                  Google OAuth Testing Sign-In
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDevModal(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] flex items-center justify-center text-base font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            <p className="text-xs text-[#475569] leading-relaxed">
              Google Client ID is not configured in environment variables. Enter student details to simulate a verified Google sign-in:
            </p>

            {devError && (
              <div
                role="alert"
                className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-xl text-xs font-semibold"
              >
                {devError}
              </div>
            )}

            <form onSubmit={handleDevSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="dev-google-name"
                  className="block text-xs font-semibold text-[#0F172A] mb-1"
                >
                  Student Name
                </label>
                <input
                  id="dev-google-name"
                  name="devName"
                  type="text"
                  value={devName}
                  onChange={(e) => setDevName(e.target.value)}
                  placeholder="Juan dela Cruz"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm text-[#0F172A] border border-[#CBD5E1] rounded-xl focus:border-[#0A4DA2] focus:outline-none bg-white"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="dev-google-email"
                  className="block text-xs font-semibold text-[#0F172A] mb-1"
                >
                  Student Email
                </label>
                <input
                  id="dev-google-email"
                  name="devEmail"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={devEmail}
                  onChange={(e) => setDevEmail(e.target.value)}
                  placeholder="student@gmail.com"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm text-[#0F172A] border border-[#CBD5E1] rounded-xl focus:border-[#0A4DA2] focus:outline-none bg-white"
                  required
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowDevModal(false)}
                  className="min-h-[42px] px-4 py-2 bg-white hover:bg-[#F8FAFC] text-[#475569] font-semibold text-xs rounded-full border border-[#CBD5E1] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 min-h-[42px] px-4 py-2 bg-[#0A4DA2] hover:bg-[#083D82] text-white font-semibold text-xs rounded-full transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center"
                >
                  {loading ? "Authenticating..." : "Sign In As Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
