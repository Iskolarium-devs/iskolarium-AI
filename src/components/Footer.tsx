"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function Footer() {
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setRole(data?.user?.role || null))
      .catch(() => setRole(null));
  }, []);

  const providerLinks = [
    { label: "Provider Portal", href: "/provider" },
    { label: "My Scholarships", href: "/provider/scholarships" },
    { label: "Official GCs", href: "/groups" },
    { label: "Organization Profile", href: "/profile" },
  ];

  const adminLinks = [
    { label: "Admin Dashboard", href: "/admin" },
    { label: "Review Queue", href: "/admin" },
  ];

  const commonLinks = [
    { label: "Explore Scholarships", href: "/" },
    { label: "Track Applications", href: "/trackers" },
    { label: "Messages", href: "/messages" },
    { label: "My Profile", href: "/profile" },
  ];

  return (
    <footer className="bg-white border-t border-gray-200 mt-auto py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="border-t border-gray-200 pt-6">
          {role === "PROVIDER" ? (
            <nav className="flex flex-wrap items-center justify-between gap-4 text-sm">
              {providerLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="text-gray-600 hover:text-blue-600 font-medium"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ) : role === "ADMIN" ? (
            <nav className="flex flex-wrap items-center justify-between gap-4 text-sm">
              {adminLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="text-gray-600 hover:text-purple-600 font-medium"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ) : (
            <nav className="flex flex-wrap items-center justify-between gap-4 text-sm">
              {commonLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="text-gray-600 hover:text-blue-600 font-medium"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </div>
    </footer>
  );
}