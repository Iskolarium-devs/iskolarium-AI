"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { StudentIcon, BackpackIcon, ChalkboardIcon, ForumIcon } from "@/components/OutlineIcons";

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
          prev.map((u) =>
            u.id === userId
              ? { ...u, status: newStatus as "ACTIVE" | "INACTIVE" | "BANNED" }
              : u
          )
        );
      }
    } catch (err) {
      console.error("Failed to update user status:", err);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (filterRole === "ALL") return true;
    return u.role === filterRole;
  });

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface-card p-6 h-36 animate-pulse" />
          ))}
        </div>
        <div className="surface-card p-6 h-64 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 text-[#0F172A]">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-[#E2E8F0]">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A4DA2] text-xs font-bold uppercase tracking-wider mb-2">
            <StudentIcon className="w-4 h-4 text-[#0A4DA2]" />
            <span>Platform Overview &amp; Governance</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
            Administrator Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-1">
            Platform metrics, scholar engagement, and account moderation.
          </p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Link
            href="/admin/scholarships"
            className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 bg-[#0A4DA2] hover:bg-[#083D82] text-white font-semibold text-xs sm:text-sm rounded-full flex items-center justify-center gap-2 transition-colors"
          >
            <BackpackIcon className="w-4 h-4 text-white" />
            <span>Open Review Queue</span>
          </Link>
        </div>
      </div>

      {metrics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="surface-card p-6">
            <div className="w-10 h-10 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#0A4DA2] mb-4">
              <StudentIcon className="w-5 h-5 text-current" />
            </div>
            <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
              Registered Scholars
            </div>
            <div className="text-3xl font-bold text-[#0F172A] mt-1 tabular-nums-strict">
              {metrics.totalUsers}
            </div>
            <div className="text-xs font-medium text-[#475569] mt-1 tabular-nums-strict">
              {metrics.totalStudents} Students, {metrics.totalAdmins} Admins
            </div>
          </div>

          <div className="surface-card p-6">
            <div className="w-10 h-10 rounded-full bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#92400E] mb-4">
              <BackpackIcon className="w-5 h-5 text-current" />
            </div>
            <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
              Active Grants
            </div>
            <div className="text-3xl font-bold text-[#0F172A] mt-1 tabular-nums-strict">
              {metrics.activeScholarships}
            </div>
            <div className="text-xs font-medium text-[#475569] mt-1 tabular-nums-strict">
              {metrics.draftScholarships} drafts in review queue
            </div>
          </div>

          <div className="surface-card p-6">
            <div className="w-10 h-10 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#0284C7] mb-4">
              <ChalkboardIcon className="w-5 h-5 text-current" />
            </div>
            <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
              Tracked Applications
            </div>
            <div className="text-3xl font-bold text-[#0F172A] mt-1 tabular-nums-strict">
              {metrics.trackedApplications}
            </div>
            <div className="text-xs font-medium text-[#475569] mt-1 tabular-nums-strict">
              {metrics.completedApplications} ready to submit
            </div>
          </div>

          <div className="surface-card p-6">
            <div className="w-10 h-10 rounded-full bg-[#DCFCE7] border border-[#86EFAC] flex items-center justify-center text-[#15803D] mb-4">
              <ForumIcon className="w-5 h-5 text-current" />
            </div>
            <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
              Community Threads
            </div>
            <div className="text-3xl font-bold text-[#0F172A] mt-1 tabular-nums-strict">
              {metrics.totalForumPosts}
            </div>
            <div className="text-xs font-medium text-[#475569] mt-1 tabular-nums-strict">
              {metrics.resolvedForumPosts} solved, {metrics.totalComments} replies
            </div>
          </div>
        </div>
      )}

      {/* User Moderation Directory Table */}
      <div className="surface-card overflow-hidden">
        <div className="px-6 sm:px-8 py-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Scholar &amp; User Directory</h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Registration records, academic profiles, and access status
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="admin-role-filter" className="text-xs font-bold text-[#475569]">
              Role:
            </label>
            <select
              id="admin-role-filter"
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="text-xs border border-[#CBD5E1] rounded-full px-3.5 py-1.5 bg-white font-semibold text-[#0F172A] focus:outline-none focus:border-[#0A4DA2] min-h-[36px] cursor-pointer"
            >
              <option value="ALL">All ({users.length})</option>
              <option value="STUDENT">Students</option>
              <option value="ADMIN">Admins</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">
              Registered scholar and administrator accounts with academic profiles and moderation controls
            </caption>
            <thead className="bg-[#F8FAFC] text-[#475569] uppercase tracking-wider border-b border-[#E2E8F0]">
              <tr>
                <th scope="col" className="py-3.5 px-6 font-bold">
                  User
                </th>
                <th scope="col" className="py-3.5 px-6 font-bold">
                  Role
                </th>
                <th scope="col" className="py-3.5 px-6 font-bold">
                  Academic Profile
                </th>
                <th scope="col" className="py-3.5 px-6 font-bold">
                  Activity
                </th>
                <th scope="col" className="py-3.5 px-6 font-bold">
                  Status
                </th>
                <th scope="col" className="py-3.5 px-6 font-bold text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-4 px-6">
                    <div className="font-bold text-[#0F172A]">{u.name}</div>
                    <div className="text-xs text-[#64748B] font-normal">{u.email}</div>
                  </td>
                  <td className="py-4 px-6">
                    <span className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-[#E2E8F0] bg-[#F1F5F9] text-[#475569] uppercase">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-[#475569]">
                    {u.studentProfile ? (
                      <div>
                        <div className="font-semibold text-[#0F172A]">
                          {u.studentProfile.university}
                        </div>
                        <div className="text-[#64748B]">{u.studentProfile.program}</div>
                        {u.studentProfile.gwa != null && (
                          <div className="text-[#0A4DA2] font-bold mt-0.5 tabular-nums-strict">
                            GWA: {u.studentProfile.gwa}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[#64748B] italic">No profile data</span>
                    )}
                  </td>
                  <td className="py-4 px-6 text-[#475569] tabular-nums-strict">
                    <div>{u._count.trackers} Trackers</div>
                    <div>{u._count.forumPosts} Posts</div>
                  </td>
                  <td className="py-4 px-6">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border ${
                        u.status === "ACTIVE"
                          ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                          : u.status === "INACTIVE"
                          ? "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
                          : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {u.status !== "ACTIVE" && (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(u.id, "ACTIVE")}
                          className="px-3 py-1 text-xs font-bold text-[#15803D] bg-[#DCFCE7] hover:bg-[#BBF7D0] border border-[#86EFAC] rounded-full transition-colors cursor-pointer"
                        >
                          Activate
                        </button>
                      )}
                      {u.status !== "INACTIVE" && (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(u.id, "INACTIVE")}
                          className="px-3 py-1 text-xs font-semibold text-[#475569] bg-white hover:bg-[#F8FAFC] rounded-full border border-[#CBD5E1] transition-colors cursor-pointer"
                        >
                          Deactivate
                        </button>
                      )}
                      {u.status !== "BANNED" && (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(u.id, "BANNED")}
                          className="px-3 py-1 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-full border border-[#FECACA] transition-colors cursor-pointer"
                        >
                          Ban
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
