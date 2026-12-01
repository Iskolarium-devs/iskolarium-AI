import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// PATCH /api/forum/[id] - Upvote, toggle resolved, or pin for 48h
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { action } = body; // "upvote" | "toggleResolved" | "pin48h"

    const post = await prisma.forumPost.findUnique({ where: { id } });
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    if (action === "upvote") {
      const existingUpvote = await prisma.postUpvote.findUnique({
        where: { userId_postId: { userId: user.id, postId: id } },
      });

      if (existingUpvote) {
        return NextResponse.json(
          { error: "You have already upvoted this post", upvotes: post.upvotes, hasUpvoted: true },
          { status: 400 }
        );
      }

      const [, updated] = await prisma.$transaction([
        prisma.postUpvote.create({ data: { userId: user.id, postId: id } }),
        prisma.forumPost.update({ where: { id }, data: { upvotes: { increment: 1 } } }),
      ]);

      return NextResponse.json({ upvotes: updated.upvotes, hasUpvoted: true });
    }

    if (action === "toggleResolved") {
      if (post.authorId !== user.id && user.role !== "ADMIN") {
        return NextResponse.json({ error: "Only the post author or admin can mark as resolved" }, { status: 403 });
      }

      const updated = await prisma.forumPost.update({
        where: { id },
        data: { isResolved: !post.isResolved },
      });
      return NextResponse.json({ isResolved: updated.isResolved });
    }

    if (action === "pin48h") {
      if (post.authorId !== user.id) {
        return NextResponse.json({ error: "Only the post author can pin this question" }, { status: 403 });
      }

      if (post.pinnedUntil && new Date(post.pinnedUntil).getTime() > Date.now()) {
        return NextResponse.json({ error: "This question is already pinned" }, { status: 400 });
      }

      const account = await prisma.userAccount.findUnique({
        where: { id: user.id },
        select: { pinCredits: true },
      });

      if (!account || account.pinCredits < 1) {
        return NextResponse.json(
          { error: "No Pin Credits available. Redeem one in the Rewards Store!" },
          { status: 400 }
        );
      }

      const pinnedUntil = new Date(Date.now() + 48 * 60 * 60 * 1000);

      await prisma.$transaction([
        prisma.userAccount.update({
          where: { id: user.id },
          data: { pinCredits: { decrement: 1 } },
        }),
        prisma.forumPost.update({
          where: { id },
          data: { pinnedUntil },
        }),
      ]);

      return NextResponse.json({
        pinnedUntil,
        isPinned: true,
        remainingPinCredits: account.pinCredits - 1,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Update post error:", error);
    return NextResponse.json({ error: "Failed to update post" }, { status: 500 });
  }
}

// GET /api/forum/[id] - Get post with comments
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { id } = await params;

    const post = await prisma.forumPost.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, name: true, role: true, activeBadge: true } },
        upvotesRel: user ? { where: { userId: user.id } } : false,
        comments: {
          include: {
            author: { select: { id: true, name: true, role: true, activeBadge: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const isAuthorAdmin = user?.role === "ADMIN";
    const isViewerPostAuthor = user?.id === post.authorId;
    const hasUpvoted = Boolean(post.upvotesRel && post.upvotesRel.length > 0);

    const safePost = {
      ...post,
      hasUpvoted,
      isOwner: Boolean(isViewerPostAuthor),
      author:
        post.isAnonymous && !isAuthorAdmin && !isViewerPostAuthor
          ? { id: "anonymous", name: "Anonymous Iskolar", role: "STUDENT", activeBadge: null }
          : post.author,
      comments: post.comments.map((c) => {
        const isCommentAuthor = user?.id === c.authorId;
        return {
          id: c.id,
          content: c.content,
          isAnonymous: c.isAnonymous,
          createdAt: c.createdAt,
          author:
            c.isAnonymous && !isAuthorAdmin && !isCommentAuthor
              ? { id: "anonymous", name: "Anonymous User", role: "STUDENT", activeBadge: null }
              : c.author,
        };
      }),
    };

    return NextResponse.json({ post: safePost });
  } catch (error) {
    console.error("Get post details error:", error);
    return NextResponse.json({ error: "Failed to fetch post" }, { status: 500 });
  }
}
