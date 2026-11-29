import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type Params = { params: Promise<{ groupId: string }> };

// PATCH /api/groups/[groupId] — update announcementOnly, name, description, category (Group ADMIN or Platform ADMIN)
export async function PATCH(req: Request, { params }: Params) {
  try {
    const { groupId } = await params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: user.id } },
    });

    if (user.role !== "ADMIN" && (!membership || membership.role !== "ADMIN")) {
      return NextResponse.json(
        { error: "Only group admins can update this channel." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name || name.length > 80) {
        return NextResponse.json(
          { error: "Group name must be 1–80 characters." },
          { status: 400 }
        );
      }
      updateData.name = name;
    }

    if (body.description !== undefined) {
      const desc = typeof body.description === "string" ? body.description.trim() : "";
      if (desc.length > 250) {
        return NextResponse.json(
          { error: "Description must be 250 characters or fewer." },
          { status: 400 }
        );
      }
      updateData.description = desc || null;
    }

    if (body.category !== undefined && typeof body.category === "string") {
      updateData.category = body.category.trim() || "General";
    }

    if (body.announcementOnly !== undefined) {
      updateData.announcementOnly = Boolean(body.announcementOnly);
    }

    if (body.isPrivate !== undefined) {
      updateData.isPrivate = Boolean(body.isPrivate);
    }

    const group = await prisma.announcementGroup.update({
      where: { id: groupId },
      data: updateData,
    });

    return NextResponse.json({ group });
  } catch (error) {
    console.error("Update group error:", error);
    return NextResponse.json({ error: "Failed to update group." }, { status: 500 });
  }
}

// DELETE /api/groups/[groupId] — delete a group (Group ADMIN or Platform ADMIN)
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const { groupId } = await params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: user.id } },
    });

    if (user.role !== "ADMIN" && (!membership || membership.role !== "ADMIN")) {
      return NextResponse.json(
        { error: "Only group admins can delete this channel." },
        { status: 403 }
      );
    }

    await prisma.announcementGroup.delete({ where: { id: groupId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete group error:", error);
    return NextResponse.json({ error: "Failed to delete group." }, { status: 500 });
  }
}
