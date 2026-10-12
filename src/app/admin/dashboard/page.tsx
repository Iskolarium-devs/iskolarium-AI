"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Metrics {
  totalUsers: number;
  totalStudents: number;
  totalAdmins: number;
  activeScholarships: number;
  draftScholarships: number;
  trackedApplications: number;
  completedApplications: number;
  totalForumPosts: number;
  resolvedForumPosts: number;
  totalComments: number;
}

interface UserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  status: "ACTIVE" | "INACTIVE" | "BANNED";
  createdAt: string;
  studentProfile: {
    university: string | null;
    program: string | null;
    gwa: number | null;
    city: string | null;
  } | null;
  _count: {
    trackers: number;
    forumPosts: number;
    comments: number;
  };
}

export default function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterRole, setFilterRole] = useState("ALL");
  const router = useRouter();

  const fetchData = async () => {
    try {
      setLoading(true);
      const [mRes, uRes] = await Promise.all([
        fetch("/api/admin/metrics"),
        fetch("/api/admin/users"),
      ]);

      if (mRes.status === 403 || uRes.status === 403) {
        router.push("/login");
        return;
      }

      const mData = await mRes.json();
      const uData = await uRes.json();

      if (mData.metrics) setMetrics(mData.metrics);
      if (uData.users) setUsers(uData.users);
    } catch (err) {
      console.error("Failed to load admin dashboard data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpdateStatus = async (userId: string, newStatus: string) => {
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, status: newStatus }),
      });
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, status: newStatus as UserItem["status"] } : u))
        );
      } else {
        const data = await res.json();
        alert(data.error || "Failed to update user status");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredUsers = filterRole === "ALL"
    ? users
    : users.filter((u) => u.role === filterRole);

  if (loading) {
    return <div className="text-center py-20 text-gray-500 text-sm">Loading admin dashboard...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Admin Operations & Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">
            Real-time platform metrics, engagement tracking, and user moderation controls.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/scholarships"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
          >
            Manage Scholarships →
          </Link>
        </div>
      </div>

      {/* Metrics Grid */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Total Users</div>
            <div className="text-3xl font-extrabold text-gray-900 mt-2">{metrics.totalUsers}</div>
            <div className="text-xs text-gray-500 mt-1">
              {metrics.totalStudents} Students · {metrics.totalAdmins} Admins
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Scholarships</div>
            <div className="text-3xl font-extrabold text-blue-600 mt-2">{metrics.activeScholarships}</div>
            <div className="text-xs text-gray-500 mt-1">
              Published active ({metrics.draftScholarships} drafts)
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Tracked Applications</div>
            <div className="text-3xl font-extrabold text-green-600 mt-2">{metrics.trackedApplications}</div>
            <div className="text-xs text-gray-500 mt-1">
              {metrics.completedApplications} ready to submit (100%)
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">Forum Engagement</div>
            <div className="text-3xl font-extrabold text-purple-600 mt-2">{metrics.totalForumPosts}</div>
            <div className="text-xs text-gray-500 mt-1">
              {metrics.resolvedForumPosts} resolved · {metrics.totalComments} comments
            </div>
          </div>
        </div>
      )}

      {/* User Moderation Section */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-gray-50">
          <div>
            <h2 className="text-base font-bold text-gray-900">User Moderation & Account Directory</h2>
            <p className="text-xs text-gray-500">View user registration details, profiles, and toggle status</p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Filter role:</span>
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5 bg-white font-medium focus:ring-blue-500"
            >
              <option value="ALL">All Accounts ({users.length})</option>
              <option value="STUDENT">Students Only</option>
              <option value="ADMIN">Admins Only</option>
            </select>
          </div>
        </div>

        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-xs font-semibold text-gray-600 uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3 text-left">User</th>
              <th className="px-6 py-3 text-left">Role</th>
              <th className="px-6 py-3 text-left">Academic Profile</th>
              <th className="px-6 py-3 text-left">Activity</th>
              <th className="px-6 py-3 text-left">Account Status</th>
              <th className="px-6 py-3 text-right">Moderation Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredUsers.map((u) => (
              <tr key={u.id} className="hover:bg-gray-50 transition">
                <td className="px-6 py-4">
                  <div className="font-semibold text-gray-900">{u.name}</div>
                  <div className="text-xs text-gray-500">{u.email}</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    Joined {new Date(u.createdAt).toLocaleDateString()}
                  </div>
                </td>

                <td className="px-6 py-4">
                  <span
                    className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${
                      u.role === "ADMIN"
                        ? "bg-purple-100 text-purple-800"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {u.role}
                  </span>
                </td>

                <td className="px-6 py-4">
                  {u.studentProfile ? (
                    <div className="text-xs text-gray-600 space-y-0.5">
                      {u.studentProfile.university && (
                        <div>🏫 {u.studentProfile.university}</div>
                      )}
                      {u.studentProfile.program && (
                        <div>📚 {u.studentProfile.program}</div>
                      )}
                      {u.studentProfile.gwa != null && (
                        <div>🎯 GWA: {u.studentProfile.gwa}</div>
                      )}
                      {u.studentProfile.city && (
                        <div>📍 {u.studentProfile.city}</div>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400 italic">No profile data</span>
                  )}
                </td>

                <td className="px-6 py-4 text-xs text-gray-600">
                  <div>Trackers: <strong>{u._count.trackers}</strong></div>
                  <div>Posts: <strong>{u._count.forumPosts}</strong></div>
                  <div>Comments: <strong>{u._count.comments}</strong></div>
                </td>

                <td className="px-6 py-4">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      u.status === "ACTIVE"
                        ? "bg-green-100 text-green-800"
                        : u.status === "BANNED"
                        ? "bg-red-100 text-red-800"
                        : "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {u.status}
                  </span>
                </td>

                <td className="px-6 py-4 text-right space-x-2">
                  {u.status !== "ACTIVE" && (
                    <button
                      onClick={() => handleUpdateStatus(u.id, "ACTIVE")}
                      className="text-xs font-semibold text-green-600 hover:text-green-800 px-2 py-1 bg-green-50 rounded"
                    >
                      Activate
                    </button>
                  )}
                  {u.status !== "INACTIVE" && (
                    <button
                      onClick={() => handleUpdateStatus(u.id, "INACTIVE")}
                      className="text-xs font-semibold text-amber-600 hover:text-amber-800 px-2 py-1 bg-amber-50 rounded"
                    >
                      Deactivate
                    </button>
                  )}
                  {u.status !== "BANNED" && (
                    <button
                      onClick={() => {
                        if (confirm(`Ban user ${u.name}? They will lose platform access.`)) {
                          handleUpdateStatus(u.id, "BANNED");
                        }
                      }}
                      className="text-xs font-semibold text-red-600 hover:text-red-800 px-2 py-1 bg-red-50 rounded"
                    >
                      Ban User
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
