import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/messages - List inbox and sent messages for current user
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const box = searchParams.get("box") || "inbox"; // "inbox" | "sent"

    if (box === "sent") {
      const sent = await prisma.privateMessage.findMany({
        where: { senderId: user.id },
        include: {
          receiver: { select: { id: true, name: true, email: true, username: true, role: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({ messages: sent });
    }

    // Inbox
    const inbox = await prisma.privateMessage.findMany({
      where: { receiverId: user.id },
      include: {
        sender: { select: { id: true, name: true, email: true, username: true, role: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const safeInbox = inbox.map((msg) => ({
      id: msg.id,
      subject: msg.subject,
      content: msg.content,
      isAnonymous: msg.isAnonymous,
      isRead: msg.isRead,
      createdAt: msg.createdAt,
      sender: msg.isAnonymous
        ? { id: "anonymous", name: "Anonymous Iskolar", email: "hidden@skolarium.local" }
        : msg.sender,
    }));

    return NextResponse.json({ messages: safeInbox });
  } catch (error) {
    console.error("List messages error:", error);
    return NextResponse.json({ error: "Failed to fetch messages" }, { status: 500 });
  }
}

// POST /api/messages - Send a private message
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { receiverUsername, receiverEmail, receiverId, subject, content, isAnonymous } = await req.json();

    if ((!receiverUsername && !receiverEmail && !receiverId) || !subject || !content) {
      return NextResponse.json(
        { error: "Recipient, subject, and content are required" },
        { status: 400 }
      );
    }

    // Resolve recipient
    let targetUser = null;
    if (receiverId) {
      targetUser = await prisma.userAccount.findUnique({ where: { id: receiverId } });
    } else if (receiverUsername) {
      const clean = String(receiverUsername).trim().replace(/^@/, "").toLowerCase();
      targetUser = await prisma.userAccount.findUnique({
        where: { username: clean },
      });
    } else if (receiverEmail) {
      const raw = String(receiverEmail).trim().toLowerCase();
      targetUser = raw.includes("@") && !raw.startsWith("@")
        ? await prisma.userAccount.findUnique({ where: { email: raw } })
        : await prisma.userAccount.findUnique({
            where: { username: raw.replace(/^@/, "") },
          });
    }

    if (!targetUser) {
      return NextResponse.json({ error: "Recipient user not found" }, { status: 404 });
    }

    if (targetUser.id === user.id) {
      return NextResponse.json({ error: "Cannot send message to yourself" }, { status: 400 });
    }

    const message = await prisma.privateMessage.create({
      data: {
        senderId: user.id,
        receiverId: targetUser.id,
        subject,
        content,
        isAnonymous: Boolean(isAnonymous),
      },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("Send message error:", error);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
