"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  BackpackIcon,
  ChalkboardIcon,
  ForumIcon,
  GraduationCapIcon,
  MessageIcon,
  StudentIcon,
  UsersGroupIcon,
} from "./OutlineIcons";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "SK").toUpperCase();
}

export default function Navbar() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const fetchCurrentUser = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data?.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, [pathname]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/me", { method: "POST" });
    } catch (err) {
      console.error("Sign-out API failed:", err);
    } finally {
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch {
        // Ignore sandbox restriction
      }
      setUser(null);
      setMobileMenuOpen(false);
      try { sessionStorage.removeItem("iskolarium_loaded"); } catch {}
      window.location.href = "/";
    }
  };

  const navLinks = user
    ? [
        // PROVIDER world — different primary links
        ...(user.role === "PROVIDER"
          ? [
              {
                href: "/provider",
                label: "Provider Portal",
                icon: <GraduationCapIcon className="w-4 h-4 text-current" />,
              },
              {
                href: "/provider/scholarships",
                label: "My Scholarships",
                icon: <BackpackIcon className="w-4 h-4 text-current" />,
              },
              {
                href: "/groups",
                label: "Announcement GCs",
                icon: <UsersGroupIcon className="w-4 h-4 text-current" />,
              },
            ]
          : user.role === "ADMIN"
            ? [
                {
                  href: "/admin",
                  label: "Admin Portal",
                  icon: <StudentIcon className="w-4 h-4 text-current" />,
                },
              ]
            : [
                // STUDENT links
                {
                  href: "/",
                  label: "Scholarships",
                  icon: <BackpackIcon className="w-4 h-4 text-current" />,
                },
                {
                  href: "/groups",
                  label: "Announcement GCs",
                  icon: <UsersGroupIcon className="w-4 h-4 text-current" />,
                },
                {
                  href: "/trackers",
                  label: "Trackers",
                  icon: <ChalkboardIcon className="w-4 h-4 text-current" />,
                },
                {
                  href: "/forum",
                  label: "Community",
                  icon: <ForumIcon className="w-4 h-4 text-current" />,
                },
                {
                  href: "/messages",
                  label: "Messages",
                  icon: <MessageIcon className="w-4 h-4 text-current" />,
                },
              ]),
      ]
    : [
        {
          href: "/#how-it-works",
          label: "How It Works",
          icon: null,
        },
        {
          href: "/#scholarships-section",
          label: "Scholarships",
          icon: null,
        },
        {
          href: "/groups",
          label: "Announcement GCs",
          icon: null,
        },
      ];

  return (
    <header className="sticky top-3 z-50 w-full pointer-events-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pointer-events-auto">
        <div className="nav-pill-shell px-3 sm:px-4 py-2 flex items-center justify-between gap-3">
          {/* Left: Iskolarium Logo & Brand Wordmark - Role-aware link */}
          <Link
            href={user?.role === "PROVIDER" ? "/provider" : user?.role === "ADMIN" ? "/admin" : "/"}
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full hover:opacity-90 transition-opacity shrink-0"
          >
            <div className="w-8 h-8 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center p-1 shrink-0">
              <Image
                src="/logo.png"
                alt="Iskolarium Logo"
                width={24}
                height={24}
                className="object-contain w-6 h-6"
                priority
              />
            </div>
            <span className="font-display font-bold text-base sm:text-lg tracking-tight text-[#0A4DA2] leading-none">
              Iskolarium
            </span>
          </Link>

          {/* Center: Clean Pill Navigation Links (Desktop) */}
          <nav
            className="hidden md:flex items-center gap-1"
            aria-label="Primary Navigation"
          >
            {navLinks.map((item) => {
              const isExactOnly = item.href === "/" || item.href === "/provider" || item.href === "/admin";
              const isActive = isExactOnly
                ? pathname === item.href
                : !item.href.startsWith("/#") && (pathname === item.href || pathname.startsWith(item.href + "/"));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-1.5 text-xs lg:text-[13px] font-semibold rounded-full flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap ${
                    isActive
                      ? "bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE] shadow-xs"
                      : "text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] border border-transparent"
                  }`}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Get Started CTA or User Avatar Pill */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {loading ? (
              <div
                className="w-28 h-9 bg-[#F1F5F9] rounded-full animate-pulse"
                aria-hidden="true"
              />
            ) : user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1] transition-colors"
                  title="Manage your academic profile"
                >
                  <span className="w-7 h-7 rounded-full bg-[#0A4DA2] text-white text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums-strict">
                    {getInitials(user.name)}
                  </span>
                  <span className="hidden lg:inline text-xs font-semibold text-[#0F172A] max-w-[110px] truncate">
                    {user.name}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3.5 py-2 text-xs font-semibold rounded-full bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:border-[#CBD5E1] transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-3.5 py-2 text-xs font-semibold text-[#475569] hover:text-[#0F172A] rounded-full hover:bg-[#F1F5F9] transition-colors"
                >
                  Log In
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 text-xs font-semibold rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white transition-colors whitespace-nowrap"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex md:hidden items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              className="w-9 h-9 flex flex-col items-center justify-center gap-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] cursor-pointer"
            >
              <span
                className={`block w-4 h-0.5 bg-[#0F172A] transition-transform duration-150 ${
                  mobileMenuOpen ? "rotate-45 translate-y-[4px]" : ""
                }`}
              />
              <span
                className={`block w-4 h-0.5 bg-[#0F172A] transition-transform duration-150 ${
                  mobileMenuOpen ? "-rotate-45 -translate-y-[4px]" : ""
                }`}
              />
            </button>
          </div>
        </div>

        {/* Mobile Floating Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-2 bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3 shadow-md">
            <nav className="space-y-1" aria-label="Mobile Navigation">
              {navLinks.map((item) => {
                const isExactOnly = item.href === "/" || item.href === "/provider" || item.href === "/admin";
                const isActive = isExactOnly
                  ? pathname === item.href
                  : !item.href.startsWith("/#") && (pathname === item.href || pathname.startsWith(item.href + "/"));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`w-full px-3.5 py-2.5 text-sm font-semibold flex items-center gap-2.5 rounded-xl transition-colors ${
                      isActive
                        ? "bg-[#EFF6FF] text-[#0A4DA2] border border-[#BFDBFE]"
                        : "text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]"
                    }`}
                    aria-current={isActive ? "page" : undefined}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="pt-3 border-t border-[#E2E8F0]">
              {user ? (
                <div className="space-y-2">
                  <Link
                    href="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-[#0A4DA2] text-white text-[11px] font-bold flex items-center justify-center">
                        {getInitials(user.name)}
                      </span>
                      <span className="text-xs font-bold text-[#0F172A]">{user.name}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#0A4DA2]">Profile →</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-2.5 px-4 text-xs font-semibold rounded-full bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 px-4 text-xs font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] rounded-full flex items-center justify-center"
                  >
                    Log In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 px-4 text-xs font-semibold rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white flex items-center justify-center"
                  >
                    Get Started
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
