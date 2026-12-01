import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/forum - List all forum posts with active 48h pins first + author badges
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 });
    }

    const [posts, account] = await Promise.all([
      prisma.forumPost.findMany({
        include: {
          author: { select: { id: true, name: true, username: true, avatarUrl: true, role: true, activeBadge: true } },
          upvotesRel: { where: { userId: user.id } },
          _count: { select: { comments: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.userAccount.findUnique({
        where: { id: user.id },
        select: { pinCredits: true },
      }),
    ]);

    const now = Date.now();

    const safePosts = posts
      .map((post) => {
        const isViewerAuthor = user.id === post.authorId;
        const isAuthorAdmin = user.role === "ADMIN";
        const hasUpvoted = Boolean(post.upvotesRel && post.upvotesRel.length > 0);
        const isPinned = Boolean(post.pinnedUntil && new Date(post.pinnedUntil).getTime() > now);

        return {
          id: post.id,
          title: post.title,
          content: post.content,
          imageUrl: post.imageUrl,
          isAnonymous: post.isAnonymous,
          isResolved: post.isResolved,
          pinnedUntil: post.pinnedUntil,
          isPinned,
          upvotes: post.upvotes,
          hasUpvoted,
          commentCount: post._count.comments,
          createdAt: post.createdAt,
          isOwner: Boolean(isViewerAuthor),
          author:
            post.isAnonymous && !isAuthorAdmin && !isViewerAuthor
              ? { id: "anonymous", name: "Anonymous Iskolar", username: null, avatarUrl: null, role: "STUDENT", activeBadge: null }
              : {
                  id: post.author.id,
                  name: post.author.name,
                  username: post.author.username ?? null,
                  avatarUrl: post.author.avatarUrl ?? null,
                  role: post.author.role,
                  activeBadge: post.author.activeBadge ?? null,
                },
        };
      })
      .sort((a, b) => Number(b.isPinned) - Number(a.isPinned));

    return NextResponse.json({
      posts: safePosts,
      pinCredits: account?.pinCredits ?? 0,
    });
  } catch (error) {
    console.error("List posts error:", error);
    return NextResponse.json({ error: "Failed to fetch forum posts" }, { status: 500 });
  }
}

// POST /api/forum - Create a new forum post
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { title, content, imageUrl, isAnonymous } = await req.json();

    if (!title || !content) {
      return NextResponse.json({ error: "Title and content are required" }, { status: 400 });
    }

    const post = await prisma.forumPost.create({
      data: {
        title,
        content,
        imageUrl: imageUrl || null,
        isAnonymous: Boolean(isAnonymous),
        authorId: user.id,
      },
      include: {
        author: { select: { id: true, name: true, role: true, activeBadge: true } },
        _count: { select: { comments: true } },
      },
    });

    return NextResponse.json(
      {
        post: {
          ...post,
          isPinned: false,
          isOwner: true,
          author: post.isAnonymous
            ? { id: "anonymous", name: "Anonymous Iskolar", role: "STUDENT", activeBadge: null }
            : post.author,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create post error:", error);
    return NextResponse.json({ error: "Failed to create post" }, { status: 500 });
  }
}
