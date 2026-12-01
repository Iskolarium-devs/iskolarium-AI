"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/hooks/useAuth";

type UserRole = "STUDENT" | "PROVIDER" | "ADMIN" | null;

export function Footer({ userRole: propRole }: { userRole?: UserRole }) {
  const pathname = usePathname();
  const { user, userRole: authRole } = useAuth();
  const role = propRole !== undefined ? propRole : authRole;
  const isLoggedIn = Boolean(user || role);

  const platformLinks =
    role === "PROVIDER"
      ? [
          { href: "/provider", label: "Provider Portal" },
          { href: "/provider/scholarships", label: "My Scholarships" },
          { href: "/groups", label: "Announcement GCs" },
        ]
      : role === "ADMIN"
        ? [
            { href: "/admin", label: "Admin Portal" },
            { href: "/groups", label: "Announcement GCs" },
          ]
        : role === "STUDENT"
          ? [
              { href: "/", label: "Explore Scholarships" },
              { href: "/groups", label: "Announcement GCs" },
              { href: "/trackers", label: "Document Trackers" },
              { href: "/forum", label: "Community Forum" },
              { href: "/messages", label: "Messages" },
            ]
          : [
              { href: "/#how-it-works", label: "How It Works" },
              { href: "/#scholarships-section", label: "Explore Scholarships" },
              { href: "/groups", label: "Announcement GCs" },
            ];

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    try {
      sessionStorage.removeItem("iskolarium_loaded");
    } catch {}
    window.location.href = "/";
  };

  if (pathname?.startsWith("/onboarding")) return null;

  return (
    <footer className="relative z-10 w-full bg-white text-[#475569] border-t border-[#E2E8F0]" role="contentinfo">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#E2E8F0]">
          <div className="md:col-span-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center p-1.5 shrink-0">
                <Image src="/logo.png" alt="Iskolarium Brand Icon" width={24} height={24} className="object-contain w-6 h-6" />
              </div>
              <div className="flex flex-col">
                <span className="font-display font-bold text-lg tracking-tight text-[#0A4DA2] leading-none">Iskolarium</span>
                <span className="text-[11px] text-[#64748B] font-semibold tracking-wide mt-1">Expanding Access, Opening Opportunities</span>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] max-w-md leading-relaxed">
              A centralized Philippine scholarship-matching platform built for clarity—structuring scattered bulletins into transparent GWA, income, and residency compatibility scores.
            </p>
            <div className="pt-1">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" aria-hidden="true" />
                Verified Ingestion Pipeline Active
              </span>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] mb-4">Platform</h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              {platformLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] mb-4">Account</h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              {isLoggedIn ? (
                <>
                  <li>
                    <Link href="/profile" className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium">
                      Profile
                    </Link>
                  </li>
                  <li>
                    <button type="button" onClick={handleSignOut} className="text-[#475569] hover:text-[#B91C1C] transition-colors inline-block py-0.5 font-medium cursor-pointer">
                      Sign Out
                    </button>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link href="/login" className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium">
                      Log In
                    </Link>
                  </li>
                  <li>
                    <Link href="/register" className="text-[#475569] hover:text-[#0A4DA2] transition-colors inline-block py-0.5 font-medium">
                      Get Started
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <p>© {new Date().getFullYear()} Iskolarium. All rights reserved.</p>
          <p>
            {role === "PROVIDER"
              ? "Empowering verified institutions to reach qualified Filipino scholars."
              : role === "ADMIN"
                ? "Platform governance, provider verification, and ingestion oversight."
                : "Built for Filipino scholars with transparent eligibility scoring."}
          </p>
        </div>
      </div>
    </footer>
  );
}
