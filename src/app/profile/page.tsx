"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function ProfilePage() {
  const [gwa, setGwa] = useState("");
  const [university, setUniversity] = useState("");
  const [program, setProgram] = useState("");
  const [city, setCity] = useState("");
  const [incomeBracket, setIncomeBracket] = useState("");
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        if (data.user) {
          setUserName(data.user.name);
          setUserEmail(data.user.email);
        }
        if (data.profile) {
          setGwa(data.profile.gwa != null ? String(data.profile.gwa) : "");
          setUniversity(data.profile.university || "");
          setProgram(data.profile.program || "");
          setCity(data.profile.city || "");
          setIncomeBracket(data.profile.incomeBracket || "");
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gwa: gwa || null,
          university: university || null,
          program: program || null,
          city: city || null,
          incomeBracket: incomeBracket || null,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to save profile");
      }

      setMessage({ text: "Profile updated successfully! Smart matches updated.", type: "success" });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setMessage({ text: err.message, type: "error" });
      } else {
        setMessage({ text: "Error saving profile", type: "error" });
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-gray-500 text-sm">Loading your profile...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 sm:p-8">
        <div className="border-b border-gray-100 pb-5 mb-6">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Student Profile</h1>
          <p className="text-sm text-gray-500 mt-1">
            Complete your academic and geographic details to unlock accurate scholarship matches.
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs text-gray-500 bg-gray-50 px-3 py-2 rounded-lg">
            <span>Logged in as:</span>
            <strong className="text-gray-800">{userName}</strong>
            <span className="text-gray-400">({userEmail})</span>
          </div>
        </div>

        {message && (
          <div
            className={`mb-6 p-4 rounded-lg text-sm border ${
              message.type === "success"
                ? "bg-green-50 border-green-200 text-green-700"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                General Weighted Average (GWA)
              </label>
              <input
                type="number"
                step="0.01"
                value={gwa}
                onChange={(e) => setGwa(e.target.value)}
                placeholder="e.g. 1.50 or 90.0"
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-400 mt-1">
                Enter your GWA (1.00–5.00 or percentage scale)
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                University / Institution
              </label>
              <input
                type="text"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                placeholder="e.g. University of the Philippines"
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Degree Program / Field of Study
              </label>
              <input
                type="text"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                placeholder="e.g. BS Computer Science"
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                City / Municipality of Residence
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Quezon City, Manila"
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Annual Household Income Bracket (Optional)
            </label>
            <select
              value={incomeBracket}
              onChange={(e) => setIncomeBracket(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select income bracket (optional)</option>
              <option value="LOW">Below ₱250,000 / year (Low Income)</option>
              <option value="LOWER_MIDDLE">₱250,000 – ₱500,000 / year (Lower Middle)</option>
              <option value="MIDDLE">₱500,000 – ₱1,000,000 / year (Middle Income)</option>
              <option value="HIGH">Above ₱1,000,000 / year (High Income)</option>
            </select>
          </div>

          <div className="pt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
            >
              ← Back to Scholarships
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm shadow-sm transition disabled:opacity-50"
            >
              {saving ? "Saving Changes..." : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
