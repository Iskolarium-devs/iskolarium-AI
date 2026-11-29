import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/groups — list public groups + private groups the user belongs to
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const whereClause =
      user.role === "ADMIN"
        ? {}
        : {
            OR: [
              { isPrivate: false },
              { creatorId: user.id },
              { members: { some: { userId: user.id } } },
            ],
          };

    const groups = await prisma.announcementGroup.findMany({
      where: whereClause,
      orderBy: [{ isOfficialProvider: "desc" }, { createdAt: "desc" }],
      include: {
        _count: { select: { members: true } },
        members: {
          where: { userId: user.id },
          select: { role: true },
        },
        creator: { select: { id: true, name: true, role: true, verificationStatus: true } },
      },
    });

    const result = groups.map((g) => {
      const isMemberOrOwner =
        g.members.length > 0 || g.creatorId === user.id || user.role === "ADMIN";

      return {
        id: g.id,
        name: g.name,
        description: g.description,
        inviteCode: isMemberOrOwner ? g.inviteCode : null,
        category: g.category,
        announcementOnly: g.announcementOnly,
        isOfficialProvider: g.isOfficialProvider,
        isPrivate: g.isPrivate,
        creatorId: g.creatorId,
        creatorName: g.creator.name,
        createdAt: g.createdAt,
        memberCount: g._count.members,
        myRole: g.members[0]?.role ?? null, // null = not a member
      };
    });

    return NextResponse.json({ groups: result });
  } catch (error) {
    console.error("List groups error:", error);
    return NextResponse.json({ error: "Failed to fetch groups" }, { status: 500 });
  }
}

// POST /api/groups — create a new group (max 3 per student, max 10 per verified provider)
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isVerifiedProvider =
      user.role === "PROVIDER" && user.verificationStatus === "VERIFIED";
    const maxGroups = isVerifiedProvider || user.role === "ADMIN" ? 10 : 3;

    const createdCount = await prisma.announcementGroup.count({
      where: { creatorId: user.id },
    });
    if (createdCount >= maxGroups) {
      return NextResponse.json(
        { error: `You have reached the maximum of ${maxGroups} created groups.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { name, description, category, announcementOnly, isPrivate } = body;

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json({ error: "Group name is required." }, { status: 400 });
    }
    if (name.trim().length > 80) {
      return NextResponse.json({ error: "Group name must be 80 characters or fewer." }, { status: 400 });
    }
    if (description && description.length > 250) {
      return NextResponse.json({ error: "Description must be 250 characters or fewer." }, { status: 400 });
    }

    const inviteCode = Array.from({ length: 8 }, () =>
      "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]
    ).join("");

    const group = await prisma.announcementGroup.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        category: category || "General",
        announcementOnly: Boolean(announcementOnly),
        isOfficialProvider: isVerifiedProvider,
        isPrivate: Boolean(isPrivate),
        inviteCode,
        creatorId: user.id,
        // Auto-add creator as ADMIN member
        members: {
          create: { userId: user.id, role: "ADMIN" },
        },
      },
    });

    return NextResponse.json({ group }, { status: 201 });
  } catch (error) {
    console.error("Create group error:", error);
    return NextResponse.json({ error: "Failed to create group" }, { status: 500 });
  }
}
