import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/forum/[id]/comments - List comments for a post
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { id: postId } = await params;

    const comments = await prisma.comment.findMany({
      where: { postId },
      include: {
        author: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    const isAuthorAdmin = user?.role === "ADMIN";

    const safeComments = comments.map((c) => {
      const isCommentAuthor = user?.id === c.authorId;
      return {
        id: c.id,
        content: c.content,
        isAnonymous: c.isAnonymous,
        createdAt: c.createdAt,
        author:
          c.isAnonymous && !isAuthorAdmin && !isCommentAuthor
            ? { id: "anonymous", name: "Anonymous User", role: "STUDENT" }
            : c.author,
      };
    });

    return NextResponse.json({ comments: safeComments });
  } catch (error) {
    console.error("List comments error:", error);
    return NextResponse.json({ error: "Failed to fetch comments" }, { status: 500 });
  }
}

// POST /api/forum/[id]/comments - Post a comment
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: postId } = await params;
    const { content, isAnonymous } = await req.json();

    if (!content || content.trim() === "") {
      return NextResponse.json({ error: "Comment content is required" }, { status: 400 });
    }

    const comment = await prisma.comment.create({
      data: {
        postId,
        authorId: user.id,
        content: content.trim(),
        isAnonymous: Boolean(isAnonymous),
      },
      include: {
        author: { select: { id: true, name: true, role: true } },
      },
    });

    return NextResponse.json({
      comment: {
        ...comment,
        author: comment.isAnonymous
          ? { id: "anonymous", name: "Anonymous User", role: "STUDENT" }
          : comment.author,
      },
    }, { status: 201 });
  } catch (error) {
    console.error("Create comment error:", error);
    return NextResponse.json({ error: "Failed to add comment" }, { status: 500 });
  }
}
