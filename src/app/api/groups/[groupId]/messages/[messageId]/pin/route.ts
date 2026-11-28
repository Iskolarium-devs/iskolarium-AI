import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type Params = { params: Promise<{ groupId: string; messageId: string }> };

// PATCH /api/groups/[groupId]/messages/[messageId]/pin — toggle isPinned (admin only)
export async function PATCH(_req: Request, { params }: Params) {
  try {
    const { groupId, messageId } = await params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify admin membership
    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: user.id } },
    });
    if (!membership || membership.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only group admins can pin or unpin messages." },
        { status: 403 }
      );
    }

    // Find message and ensure it belongs to this group
    const existing = await prisma.groupMessage.findFirst({
      where: { id: messageId, groupId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    const updated = await prisma.groupMessage.update({
      where: { id: messageId },
      data: { isPinned: !existing.isPinned },
      include: { sender: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ message: updated });
  } catch (error) {
    console.error("Pin message error:", error);
    return NextResponse.json({ error: "Failed to toggle pin" }, { status: 500 });
  }
}
