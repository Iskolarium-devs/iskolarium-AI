import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ handle: string }> }
) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { handle } = await params;
    const clean = decodeURIComponent(handle).replace(/^@/, "").trim();

    const scholar = await prisma.userAccount.findFirst({
      where: {
        OR: [
          { username: clean.toLowerCase() },
          { id: clean },
        ],
      },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        avatarUrl: true,
        bio: true,
        scoutPoints: true,
        activeBadge: true,
        createdAt: true,
        studentProfile: {
          select: {
            university: true,
            program: true,
            city: true,
          },
        },
        forumPosts: {
          where: { isAnonymous: false },
          include: {
            _count: { select: { comments: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
    });

    if (!scholar) {
      return NextResponse.json({ error: "Scholar not found" }, { status: 404 });
    }

    const existingContact =
      viewer.id !== scholar.id
        ? await prisma.userContact.findUnique({
            where: { ownerId_contactId: { ownerId: viewer.id, contactId: scholar.id } },
          })
        : null;

    return NextResponse.json({
      isSelf: viewer.id === scholar.id,
      isContact: Boolean(existingContact),
      scholar: {
        id: scholar.id,
        name: scholar.name,
        username: scholar.username,
        role: scholar.role,
        avatarUrl: scholar.avatarUrl,
        bio: scholar.bio,
        scoutPoints: scholar.scoutPoints,
        activeBadge: scholar.activeBadge,
        createdAt: scholar.createdAt,
        university: scholar.studentProfile?.university ?? null,
        program: scholar.studentProfile?.program ?? null,
        city: scholar.studentProfile?.city ?? null,
      },
      posts: scholar.forumPosts.map((p) => ({
        id: p.id,
        title: p.title,
        content: p.content,
        isResolved: p.isResolved,
        upvotes: p.upvotes,
        commentsCount: p._count.comments,
        createdAt: p.createdAt,
      })),
    });
  } catch (error) {
    console.error("Fetch public scholar error:", error);
    return NextResponse.json({ error: "Failed to fetch scholar profile" }, { status: 500 });
  }
}
