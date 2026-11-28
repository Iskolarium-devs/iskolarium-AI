import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/admin/groups — list all Announcement GCs for moderation
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const groups = await prisma.announcementGroup.findMany({
      orderBy: [{ isOfficialProvider: "desc" }, { createdAt: "desc" }],
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            organizationName: true,
            verificationStatus: true,
          },
        },
        _count: {
          select: { members: true, messages: true },
        },
      },
    });

    return NextResponse.json({
      groups: groups.map((g) => ({
        id: g.id,
        name: g.name,
        description: g.description,
        inviteCode: g.inviteCode,
        category: g.category,
        announcementOnly: g.announcementOnly,
        isOfficialProvider: g.isOfficialProvider,
        createdAt: g.createdAt,
        memberCount: g._count.members,
        messageCount: g._count.messages,
        creator: g.creator,
      })),
    });
  } catch (error) {
    console.error("Admin list groups error:", error);
    return NextResponse.json({ error: "Failed to fetch groups" }, { status: 500 });
  }
}

// PATCH /api/admin/groups — toggle announcementOnly or isOfficialProvider
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { groupId, announcementOnly, isOfficialProvider } = await req.json();
    if (!groupId) {
      return NextResponse.json({ error: "groupId is required" }, { status: 400 });
    }

    const updateData: Record<string, unknown> = {};
    if (announcementOnly !== undefined) {
      updateData.announcementOnly = Boolean(announcementOnly);
    }
    if (isOfficialProvider !== undefined) {
      updateData.isOfficialProvider = Boolean(isOfficialProvider);
    }

    const group = await prisma.announcementGroup.update({
      where: { id: groupId },
      data: updateData,
    });

    return NextResponse.json({ group });
  } catch (error) {
    console.error("Admin update group error:", error);
    return NextResponse.json({ error: "Failed to update group" }, { status: 500 });
  }
}

// DELETE /api/admin/groups — remove a moderated group
export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    let groupId = searchParams.get("groupId");
    if (!groupId) {
      const body = await req.json().catch(() => ({}));
      groupId = body?.groupId ?? null;
    }

    if (!groupId) {
      return NextResponse.json({ error: "groupId is required" }, { status: 400 });
    }

    await prisma.announcementGroup.delete({ where: { id: groupId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin delete group error:", error);
    return NextResponse.json({ error: "Failed to delete group" }, { status: 500 });
  }
}
