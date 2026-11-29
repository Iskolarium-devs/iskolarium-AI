import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// PATCH /api/forum/[id] - Upvote or toggle resolved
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
    const { action } = body; // "upvote" | "toggleResolved"

    const post = await prisma.forumPost.findUnique({ where: { id } });
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    if (action === "upvote") {
      // Check if user has already upvoted this post
      const existingUpvote = await prisma.postUpvote.findUnique({
        where: {
          userId_postId: {
            userId: user.id,
            postId: id,
          },
        },
      });

      if (existingUpvote) {
        return NextResponse.json(
          { error: "You have already upvoted this post", upvotes: post.upvotes, hasUpvoted: true },
          { status: 400 }
        );
      }

      // Record upvote and increment count atomically
      const [, updated] = await prisma.$transaction([
        prisma.postUpvote.create({
          data: {
            userId: user.id,
            postId: id,
          },
        }),
        prisma.forumPost.update({
          where: { id },
          data: { upvotes: { increment: 1 } },
        }),
      ]);

      return NextResponse.json({ upvotes: updated.upvotes, hasUpvoted: true });
    }

    if (action === "toggleResolved") {
      // Only author or admin can mark resolved
      if (post.authorId !== user.id && user.role !== "ADMIN") {
        return NextResponse.json({ error: "Only the post author or admin can mark as resolved" }, { status: 403 });
      }

      const updated = await prisma.forumPost.update({
        where: { id },
        data: { isResolved: !post.isResolved },
      });
      return NextResponse.json({ isResolved: updated.isResolved });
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
        author: { select: { id: true, name: true, role: true } },
        upvotesRel: user ? { where: { userId: user.id } } : false,
        comments: {
          include: {
            author: { select: { id: true, name: true, role: true } },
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
      author: post.isAnonymous && !isAuthorAdmin && !isViewerPostAuthor
        ? { id: "anonymous", name: "Anonymous Iskolar", role: "STUDENT" }
        : post.author,
      comments: post.comments.map((c) => {
        const isCommentAuthor = user?.id === c.authorId;
        return {
          id: c.id,
          content: c.content,
          isAnonymous: c.isAnonymous,
          createdAt: c.createdAt,
          author: c.isAnonymous && !isAuthorAdmin && !isCommentAuthor
            ? { id: "anonymous", name: "Anonymous User", role: "STUDENT" }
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
