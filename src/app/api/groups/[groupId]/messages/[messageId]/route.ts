import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type Params = { params: Promise<{ groupId: string; messageId: string }> };

// DELETE /api/groups/[groupId]/messages/[messageId] — remove message (Group ADMIN, sender, or Platform ADMIN)
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const { groupId, messageId } = await params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const message = await prisma.groupMessage.findFirst({
      where: { id: messageId, groupId },
    });

    if (!message) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: user.id } },
    });

    const isGroupAdmin = membership?.role === "ADMIN";
    const isSender = message.senderId === user.id;
    const isPlatformAdmin = user.role === "ADMIN";

    if (!isGroupAdmin && !isSender && !isPlatformAdmin) {
      return NextResponse.json(
        { error: "You do not have permission to delete this message." },
        { status: 403 }
      );
    }

    await prisma.groupMessage.delete({ where: { id: messageId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete group message error:", error);
    return NextResponse.json({ error: "Failed to delete message." }, { status: 500 });
  }
}
