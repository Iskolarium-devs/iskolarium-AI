import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// POST /api/groups/join — join a group via invite code (enforces private scholar gate)
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { inviteCode } = body;

    if (!inviteCode || typeof inviteCode !== "string") {
      return NextResponse.json({ error: "Invite code is required." }, { status: 400 });
    }

    const group = await prisma.announcementGroup.findUnique({
      where: { inviteCode: inviteCode.trim() },
    });
    if (!group) {
      return NextResponse.json({ error: "Invalid invite code." }, { status: 404 });
    }

    const existing = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: group.id, userId: user.id } },
    });

    if (!existing) {
      if (group.isPrivate && user.role !== "ADMIN" && group.creatorId !== user.id) {
        const acceptedApp = await prisma.application.findFirst({
          where: {
            studentId: user.id,
            status: "ACCEPTED",
            scholarship: {
              linkedGroupId: group.id,
            },
          },
        });

        if (!acceptedApp) {
          return NextResponse.json(
            {
              error:
                "This is a private scholar group. Only students accepted into the linked scholarship can join.",
            },
            { status: 403 }
          );
        }
      }

      await prisma.groupMember.create({
        data: { groupId: group.id, userId: user.id, role: "MEMBER" },
      });
    }

    return NextResponse.json({ groupId: group.id });
  } catch (error) {
    console.error("Join group error:", error);
    return NextResponse.json({ error: "Failed to join group" }, { status: 500 });
  }
}
