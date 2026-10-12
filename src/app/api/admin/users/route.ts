import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/admin/users - List users with status and profile info
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const users = await prisma.userAccount.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        studentProfile: {
          select: {
            university: true,
            program: true,
            gwa: true,
            city: true,
          },
        },
        _count: {
          select: {
            trackers: true,
            forumPosts: true,
            comments: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error("List users error:", error);
    return NextResponse.json({ error: "Failed to list users" }, { status: 500 });
  }
}

// PATCH /api/admin/users - Update user status (e.g. ACTIVE, INACTIVE, BANNED)
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { userId, status } = await req.json();

    if (!userId || !["ACTIVE", "INACTIVE", "BANNED"].includes(status)) {
      return NextResponse.json({ error: "Valid userId and status (ACTIVE, INACTIVE, BANNED) required" }, { status: 400 });
    }

    // Prevent admin self-ban
    if (userId === user.id && status === "BANNED") {
      return NextResponse.json({ error: "Cannot ban your own account" }, { status: 400 });
    }

    const updatedUser = await prisma.userAccount.update({
      where: { id: userId },
      data: { status },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
      },
    });

    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    console.error("Update user status error:", error);
    return NextResponse.json({ error: "Failed to update user status" }, { status: 500 });
  }
}
