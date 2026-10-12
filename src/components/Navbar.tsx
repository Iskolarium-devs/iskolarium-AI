"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export default function Navbar() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/me", { method: "POST" });
    setUser(null);
    router.push("/login");
    router.refresh();
  };

  return (
    <header className="bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex items-center space-x-3">
            <Link href="/" className="text-xl font-bold text-blue-600 tracking-tight">
              IskolarHub
            </Link>
            <span className="text-xs bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded">
              Phase 1 Core
            </span>
          </div>

          <nav className="flex items-center space-x-4">
            <Link href="/" className="text-sm font-medium text-gray-700 hover:text-blue-600">
              Browse Scholarships
            </Link>
            <Link href="/forum" className="text-sm font-medium text-gray-700 hover:text-blue-600">
              Community Forum
            </Link>

            {!loading && (
              <>
                {user ? (
                  <div className="flex items-center space-x-4">
                    <Link
                      href="/trackers"
                      className="text-sm font-medium text-gray-700 hover:text-blue-600"
                    >
                      Track Applications
                    </Link>
                    <Link
                      href="/messages"
                      className="text-sm font-medium text-gray-700 hover:text-blue-600"
                    >
                      Messages
                    </Link>
                    <Link
                      href="/profile"
                      className="text-sm font-medium text-gray-700 hover:text-blue-600"
                    >
                      My Profile
                    </Link>
                    {user.role === "ADMIN" && (
                      <div className="flex items-center space-x-2">
                        <Link
                          href="/admin/dashboard"
                          className="text-sm font-medium text-purple-600 hover:text-purple-800 bg-purple-50 px-2.5 py-1 rounded-md"
                        >
                          Dashboard
                        </Link>
                        <Link
                          href="/admin/scholarships"
                          className="text-sm font-medium text-purple-600 hover:text-purple-800 bg-purple-50 px-2.5 py-1 rounded-md"
                        >
                          Scholarships
                        </Link>
                      </div>
                    )}
                    <span className="text-sm text-gray-600">
                      Hi, <strong className="text-gray-900">{user.name}</strong> ({user.role})
                    </span>
                    <button
                      onClick={handleLogout}
                      className="text-sm font-medium text-red-600 hover:text-red-700"
                    >
                      Log Out
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center space-x-3">
                    <Link
                      href="/login"
                      className="text-sm font-medium text-gray-700 hover:text-blue-600"
                    >
                      Log In
                    </Link>
                    <Link
                      href="/register"
                      className="text-sm font-medium bg-blue-600 text-white px-3.5 py-1.5 rounded-md hover:bg-blue-700 shadow-sm"
                    >
                      Register
                    </Link>
                  </div>
                )}
              </>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}
