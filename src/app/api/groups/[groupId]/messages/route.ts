import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type Params = { params: Promise<{ groupId: string }> };

// GET /api/groups/[groupId]/messages — return 3 pinned + 30 most recent messages
export async function GET(_req: Request, { params }: Params) {
  try {
    const { groupId } = await params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify membership
    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: user.id } },
    });
    if (!membership) {
      return NextResponse.json({ error: "You are not a member of this group." }, { status: 403 });
    }

    // Pinned announcements (max 3)
    const pinned = await prisma.groupMessage.findMany({
      where: { groupId, isPinned: true },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { sender: { select: { id: true, name: true } } },
    });

    // 30 most recent messages (non-pinned + pinned together, chronological)
    const recent = await prisma.groupMessage.findMany({
      where: { groupId },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { sender: { select: { id: true, name: true } } },
    });

    // Reverse to chronological order for display
    const messages = [...recent].reverse();

    const group = await prisma.announcementGroup.findUnique({
      where: { id: groupId },
      include: { _count: { select: { members: true } } },
    });
    return NextResponse.json({
      group: group ? {
        id: group.id,
        name: group.name,
        description: group.description,
        inviteCode: group.inviteCode,
        category: group.category,
        announcementOnly: group.announcementOnly,
        isOfficialProvider: group.isOfficialProvider,
        isPrivate: group.isPrivate,
        memberCount: group._count.members,
        myRole: membership.role,
      } : null,
      pinned,
      messages,
      myRole: membership.role,
    });
  } catch (error) {
    console.error("Get messages error:", error);
    return NextResponse.json({ error: "Failed to fetch messages" }, { status: 500 });
  }
}

// POST /api/groups/[groupId]/messages — send a message
export async function POST(req: Request, { params }: Params) {
  try {
    const { groupId } = await params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify membership
    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: user.id } },
    });
    if (!membership) {
      return NextResponse.json({ error: "You are not a member of this group." }, { status: 403 });
    }

    // Check announcementOnly mode
    const group = await prisma.announcementGroup.findUnique({ where: { id: groupId } });
    if (!group) {
      return NextResponse.json({ error: "Group not found." }, { status: 404 });
    }
    if (group.announcementOnly && membership.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only group admins can post in announcement-only channels." },
        { status: 403 }
      );
    }

    // 3-second cooldown — check last message from this user in this group
    const lastMessage = await prisma.groupMessage.findFirst({
      where: { groupId, senderId: user.id },
      orderBy: { createdAt: "desc" },
    });
    if (lastMessage) {
      const secondsSinceLast = (Date.now() - lastMessage.createdAt.getTime()) / 1000;
      if (secondsSinceLast < 3) {
        return NextResponse.json(
          { error: "Please wait a moment before sending another message." },
          { status: 429 }
        );
      }
    }

    const body = await req.json();
    const { content } = body;

    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json({ error: "Message content is required." }, { status: 400 });
    }
    if (content.trim().length > 1000) {
      return NextResponse.json({ error: "Message must be 1000 characters or fewer." }, { status: 400 });
    }

    const message = await prisma.groupMessage.create({
      data: {
        groupId,
        senderId: user.id,
        content: content.trim(),
      },
      include: { sender: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("Send message error:", error);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
