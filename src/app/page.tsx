"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Criteria {
  minGwa: number | null;
  targetUniversity: string | null;
  targetProgram: string | null;
  targetCity: string | null;
}

interface Scholarship {
  id: string;
  title: string;
  provider: string;
  description: string;
  awardAmount: string | null;
  deadlineDate: string | null;
  applicationLink: string;
  status: string;
  criteria: Criteria | null;
  isMatched: boolean;
}

interface Profile {
  gwa: number | null;
  university: string | null;
  program: string | null;
  city: string | null;
}

export default function HomePage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [hasProfile, setHasProfile] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [filterMatchedOnly, setFilterMatchedOnly] = useState(false);
  const [filterExpired, setFilterExpired] = useState(true);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchScholarships = async (hideExpired: boolean) => {
    try {
      setLoading(true);
      const url = `/api/scholarships/matched?includeExpired=${!hideExpired}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.scholarships) {
        setScholarships(data.scholarships);
        setHasProfile(data.hasProfile);
        setProfile(data.profile || null);
      }
    } catch (err) {
      console.error("Failed to load scholarships:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScholarships(filterExpired);
  }, [filterExpired]);

  const displayedList = filterMatchedOnly && hasProfile
    ? scholarships.filter((s) => s.isMatched)
    : scholarships;

  const matchedCount = scholarships.filter((s) => s.isMatched).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Hero header */}
      <div className="text-center max-w-2xl mx-auto mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight sm:text-4xl">
          Empowering Every Filipino Iskolar
        </h1>
        <p className="mt-3 text-base text-gray-500">
          Discover verified scholarships matching your academic achievements, university, and degree program.
        </p>
      </div>

      {/* Smart Match Banner */}
      {hasProfile ? (
        <div className="mb-8 p-4 sm:p-5 bg-blue-50 border border-blue-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🎯</span>
            <div>
              <div className="font-semibold text-blue-900 text-sm">
                Smart Matching Active
              </div>
              <div className="text-xs text-blue-700 mt-0.5">
                Matched <strong>{matchedCount}</strong> out of {scholarships.length} scholarships to your profile
                {profile?.university ? ` (${profile.university}` : ""}
                {profile?.gwa != null ? `, GWA: ${profile.gwa}` : ""}
                {profile?.program ? `, ${profile.program})` : profile?.university ? ")" : ""}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/profile"
              className="text-xs font-medium text-blue-700 hover:text-blue-900 bg-white px-3 py-1.5 rounded-md border border-blue-200 shadow-sm"
            >
              Edit Profile
            </Link>
          </div>
        </div>
      ) : (
        <div className="mb-8 p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">💡</span>
            <div>
              <div className="font-semibold text-amber-900 text-sm">
                Get Personalized Recommendations
              </div>
              <div className="text-xs text-amber-700 mt-0.5">
                Set up your student profile (GWA, University, Program, City) to filter and highlight scholarships tailored to you.
              </div>
            </div>
          </div>
          <Link
            href="/profile"
            className="text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 px-3.5 py-1.5 rounded-lg border border-amber-300"
          >
            Complete Profile →
          </Link>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pb-4 border-b border-gray-200">
        <h2 className="text-xl font-bold text-gray-900">
          Available Scholarships ({displayedList.length})
        </h2>

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-gray-700">
          {hasProfile && (
            <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 border border-gray-200 rounded-lg shadow-sm">
              <input
                type="checkbox"
                checked={filterMatchedOnly}
                onChange={(e) => setFilterMatchedOnly(e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500"
              />
              <span>Show Eligible Only ({matchedCount})</span>
            </label>
          )}

          <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 border border-gray-200 rounded-lg shadow-sm">
            <input
              type="checkbox"
              checked={filterExpired}
              onChange={(e) => setFilterExpired(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <span>Hide Expired Deadlines</span>
          </label>
        </div>
      </div>

      {/* Scholarship Cards Grid */}
      {loading ? (
        <div className="text-center py-16 text-gray-500 text-sm">Loading scholarships...</div>
      ) : displayedList.length === 0 ? (
        <div className="text-center py-16 bg-white border border-gray-200 rounded-xl">
          <p className="text-gray-500">No scholarships matched the selected filters.</p>
          {filterMatchedOnly && (
            <button
              onClick={() => setFilterMatchedOnly(false)}
              className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
            >
              Show all published scholarships
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedList.map((s) => {
            const isDeadlinePassed = s.deadlineDate && new Date(s.deadlineDate) < new Date();

            return (
              <div
                key={s.id}
                className={`bg-white border rounded-xl p-6 shadow-sm hover:shadow transition flex flex-col justify-between ${
                  hasProfile && s.isMatched
                    ? "border-blue-400 ring-1 ring-blue-300"
                    : "border-gray-200"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold px-2 py-0.5 bg-blue-50 text-blue-700 rounded truncate">
                      {s.provider}
                    </span>
                    {hasProfile && s.isMatched && (
                      <span className="text-[11px] font-bold px-2 py-0.5 bg-green-100 text-green-800 rounded-full flex items-center gap-1 shrink-0">
                        ✓ Eligible
                      </span>
                    )}
                  </div>

                  <h3 className="text-lg font-bold text-gray-900 line-clamp-1">{s.title}</h3>
                  <p className="text-sm text-gray-600 mt-2 line-clamp-3">{s.description}</p>

                  {s.criteria && (
                    <div className="mt-4 pt-3 border-t border-gray-100 space-y-1 text-xs text-gray-500">
                      {s.criteria.minGwa != null && (
                        <div>
                          🎯 <strong>Min GWA:</strong> {s.criteria.minGwa}
                        </div>
                      )}
                      {s.criteria.targetUniversity && (
                        <div>
                          🏫 <strong>University:</strong> {s.criteria.targetUniversity}
                        </div>
                      )}
                      {s.criteria.targetProgram && (
                        <div>
                          📚 <strong>Program:</strong> {s.criteria.targetProgram}
                        </div>
                      )}
                      {s.criteria.targetCity && (
                        <div>
                          📍 <strong>City:</strong> {s.criteria.targetCity}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-gray-400 font-medium">
                      {s.deadlineDate ? (
                        <span className={isDeadlinePassed ? "text-red-500 font-semibold" : ""}>
                          Due {new Date(s.deadlineDate).toLocaleDateString()}
                          {isDeadlinePassed ? " (Expired)" : ""}
                        </span>
                      ) : (
                        "Rolling Deadline"
                      )}
                    </div>
                    <div className="text-sm font-semibold text-gray-800">
                      {s.awardAmount || "Contact Provider"}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await fetch("/api/trackers", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ scholarshipId: s.id }),
                          });
                          if (res.status === 401) {
                            router.push("/login");
                            return;
                          }
                          router.push("/trackers");
                        } catch (err) {
                          console.error(err);
                        }
                      }}
                      className="inline-flex items-center text-xs font-semibold px-2.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg border border-gray-200 shadow-sm"
                    >
                      + Save & Track
                    </button>
                    <a
                      href={s.applicationLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-xs font-semibold px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-sm"
                    >
                      Apply ↗
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
