import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { comparePassword, getCurrentUser, hashPassword } from "@/lib/auth";

export async function GET() {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [account, profile, posts, messages, myMemberships, trackersCount, savedContactsRows] =
      await Promise.all([
        prisma.userAccount.findUnique({
          where: { id: sessionUser.id },
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            role: true,
            avatarUrl: true,
            bio: true,
            scoutPoints: true,
            activeBadge: true,
            createdAt: true,
          },
        }),
        prisma.studentProfile.findUnique({
          where: { userId: sessionUser.id },
        }),
        prisma.forumPost.findMany({
          where: { authorId: sessionUser.id },
          include: {
            _count: { select: { comments: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.privateMessage.findMany({
          where: {
            OR: [{ senderId: sessionUser.id }, { receiverId: sessionUser.id }],
          },
          include: {
            sender: {
              select: { id: true, name: true, email: true, username: true, role: true, avatarUrl: true },
            },
            receiver: {
              select: { id: true, name: true, email: true, username: true, role: true, avatarUrl: true },
            },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.groupMember.findMany({
          where: { userId: sessionUser.id },
          select: { groupId: true },
        }),
        prisma.applicationTracker.count({
          where: { userId: sessionUser.id },
        }),
        prisma.userContact.findMany({
          where: { ownerId: sessionUser.id },
          include: {
            contact: {
              select: { id: true, name: true, email: true, username: true, role: true, avatarUrl: true },
            },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

    // Build deduplicated contact list from private message history
    const contactMap = new Map<
      string,
      {
        id: string;
        name: string;
        email: string;
        username: string | null;
        role: string;
        avatarUrl: string | null;
        lastSubject: string;
        lastMessage: string;
        lastAt: Date;
        unreadCount: number;
      }
    >();

    for (const msg of messages) {
      const isIncoming = msg.receiverId === sessionUser.id;
      if (isIncoming && msg.isAnonymous) continue;

      const peer = isIncoming ? msg.sender : msg.receiver;
      if (!peer || peer.id === sessionUser.id) continue;

      const existing = contactMap.get(peer.id);
      if (!existing) {
        contactMap.set(peer.id, {
          id: peer.id,
          name: peer.name,
          email: peer.email,
          username: peer.username,
          role: peer.role,
          avatarUrl: peer.avatarUrl,
          lastSubject: msg.subject,
          lastMessage: msg.content,
          lastAt: msg.createdAt,
          unreadCount: isIncoming && !msg.isRead ? 1 : 0,
        });
      } else if (isIncoming && !msg.isRead) {
        existing.unreadCount += 1;
      }
    }

    for (const sc of savedContactsRows) {
      const p = sc.contact;
      if (!contactMap.has(p.id)) {
        contactMap.set(p.id, {
          id: p.id,
          name: p.name,
          email: p.email,
          username: p.username,
          role: p.role,
          avatarUrl: p.avatarUrl,
          lastSubject: "Saved Contact",
          lastMessage: "Added from scholar profile",
          lastAt: sc.createdAt,
          unreadCount: 0,
        });
      }
    }

    const contacts = Array.from(contactMap.values());

    // Suggest peers from shared Announcement GCs who aren't already in contacts
    const groupIds = myMemberships.map((m) => m.groupId);
    const suggestedPeers: {
      id: string;
      name: string;
      email: string;
      role: string;
      avatarUrl: string | null;
      sharedGroup: string;
    }[] = [];

    if (groupIds.length > 0) {
      const peerRows = await prisma.groupMember.findMany({
        where: {
          groupId: { in: groupIds },
          userId: { not: sessionUser.id },
        },
        include: {
          group: { select: { name: true } },
          user: {
            select: { id: true, name: true, email: true, role: true, avatarUrl: true },
          },
        },
        take: 40,
      });

      const seenPeers = new Set(contactMap.keys());
      for (const row of peerRows) {
        if (seenPeers.has(row.user.id)) continue;
        seenPeers.add(row.user.id);
        suggestedPeers.push({
          id: row.user.id,
          name: row.user.name,
          email: row.user.email,
          role: row.user.role,
          avatarUrl: row.user.avatarUrl,
          sharedGroup: row.group.name,
        });
        if (suggestedPeers.length >= 12) break;
      }
    }

    return NextResponse.json({
      account,
      profile,
      posts: posts.map((p) => ({
        id: p.id,
        title: p.title,
        content: p.content,
        isAnonymous: p.isAnonymous,
        isResolved: p.isResolved,
        upvotes: p.upvotes,
        commentsCount: p._count.comments,
        createdAt: p.createdAt,
      })),
      contacts,
      suggestedPeers,
      stats: {
        postsCount: posts.length,
        resolvedCount: posts.filter((p) => p.isResolved).length,
        contactsCount: contacts.length,
        trackersCount,
      },
    });
  } catch (error) {
    console.error("Profile hub GET error:", error);
    return NextResponse.json({ error: "Failed to load profile hub" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const updateData: {
      name?: string;
      bio?: string | null;
      avatarUrl?: string | null;
      passwordHash?: string;
    } = {};

    if (typeof body.name === "string") {
      const trimmed = body.name.trim();
      if (trimmed.length < 2 || trimmed.length > 80) {
        return NextResponse.json(
          { error: "Display name must be between 2 and 80 characters." },
          { status: 400 }
        );
      }
      updateData.name = trimmed;
    }

    if (body.bio !== undefined) {
      const bio = typeof body.bio === "string" ? body.bio.trim() : "";
      if (bio.length > 200) {
        return NextResponse.json(
          { error: "Bio must be 200 characters or fewer." },
          { status: 400 }
        );
      }
      updateData.bio = bio || null;
    }

    if (body.avatarUrl !== undefined) {
      if (body.avatarUrl === null || body.avatarUrl === "") {
        updateData.avatarUrl = null;
      } else if (typeof body.avatarUrl === "string") {
        const isValidDataUrl = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
          body.avatarUrl
        );
        if (!isValidDataUrl || body.avatarUrl.length > 350_000) {
          return NextResponse.json(
            { error: "Invalid image format or file too large." },
            { status: 400 }
          );
        }
        updateData.avatarUrl = body.avatarUrl;
      }
    }

    if (body.currentPassword || body.newPassword) {
      if (!body.currentPassword || !body.newPassword) {
        return NextResponse.json(
          { error: "Both current and new passwords are required." },
          { status: 400 }
        );
      }
      if (String(body.newPassword).length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters." },
          { status: 400 }
        );
      }
      const fullUser = await prisma.userAccount.findUnique({
        where: { id: sessionUser.id },
        select: { passwordHash: true },
      });
      if (!fullUser || !(await comparePassword(String(body.currentPassword), fullUser.passwordHash))) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      updateData.passwordHash = await hashPassword(String(body.newPassword));
    }

    const updated = await prisma.userAccount.update({
      where: { id: sessionUser.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        bio: true,
        scoutPoints: true,
      },
    });

    return NextResponse.json({ account: updated });
  } catch (error) {
    console.error("Profile hub PATCH error:", error);
    return NextResponse.json({ error: "Failed to update account" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const postId = searchParams.get("postId");
    if (!postId) {
      return NextResponse.json({ error: "Missing postId" }, { status: 400 });
    }

    const post = await prisma.forumPost.findUnique({
      where: { id: postId },
      select: { authorId: true },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    if (post.authorId !== sessionUser.id && sessionUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.forumPost.delete({ where: { id: postId } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Profile hub DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete post" }, { status: 500 });
  }
}
