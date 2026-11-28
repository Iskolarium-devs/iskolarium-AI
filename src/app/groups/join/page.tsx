"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { UsersGroupIcon } from "@/components/OutlineIcons";
import Link from "next/link";

function JoinGroupContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const code = searchParams.get("code");

  const [status, setStatus] = useState<"loading" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!code) {
      setStatus("error");
      setErrorMsg("No invite code provided. Please use a valid invite link.");
      return;
    }

    async function joinGroup() {
      try {
        const res = await fetch("/api/groups/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inviteCode: code }),
        });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          setStatus("error");
          setErrorMsg(data.error ?? "Failed to join the group.");
          return;
        }
        router.replace(`/groups/${data.groupId}`);
      } catch {
        setStatus("error");
        setErrorMsg("Network error. Please try again.");
      }
    }

    joinGroup();
  }, [code, router]);

  return (
    <div className="surface-card p-8 max-w-sm w-full text-center space-y-5">
      <div className="w-14 h-14 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center mx-auto">
        <UsersGroupIcon className="w-6 h-6 text-[#0A4DA2]" />
      </div>

      {status === "loading" && (
        <>
          <h1 className="text-base font-bold text-[#0F172A]">Joining Announcement GC…</h1>
          <p className="text-xs text-[#475569]">Verifying your invite code and adding you to the circle.</p>
          <div className="flex justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-[#0A4DA2] border-t-transparent animate-spin" />
          </div>
        </>
      )}

      {status === "error" && (
        <>
          <h1 className="text-base font-bold text-[#0F172A]">Unable to Join</h1>
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2 font-semibold">
            {errorMsg}
          </p>
          <div className="space-y-2">
            <Link
              href="/groups"
              className="w-full min-h-[40px] px-4 py-2.5 rounded-full bg-[#0A4DA2] hover:bg-[#083D82] text-white text-xs font-semibold transition-colors flex items-center justify-center"
            >
              Browse Announcement GCs
            </Link>
            <Link
              href="/"
              className="block text-xs text-[#64748B] hover:text-[#0F172A] hover:underline transition-colors"
            >
              Go to home
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export default function JoinGroupPage() {
  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <Suspense
        fallback={
          <div className="surface-card p-8 max-w-sm w-full text-center space-y-4">
            <div className="w-6 h-6 rounded-full border-2 border-[#0A4DA2] border-t-transparent animate-spin mx-auto" />
            <p className="text-xs text-[#64748B]">Loading invite…</p>
          </div>
        }
      >
        <JoinGroupContent />
      </Suspense>
    </div>
  );
}
