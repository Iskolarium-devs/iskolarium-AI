import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// POST /api/trackers/[id]/checklist - Add a custom checklist item
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: trackerId } = await params;
    const { title } = await req.json();

    if (!title || title.trim() === "") {
      return NextResponse.json({ error: "Item title is required" }, { status: 400 });
    }

    const tracker = await prisma.applicationTracker.findUnique({
      where: { id: trackerId },
      include: { checklistItems: true },
    });

    if (!tracker || tracker.userId !== user.id) {
      return NextResponse.json({ error: "Tracker not found or forbidden" }, { status: 404 });
    }

    await prisma.checklistItem.create({
      data: {
        trackerId,
        title: title.trim(),
        isCompleted: false,
      },
    });

    // Recalculate progress
    const allItems = await prisma.checklistItem.findMany({ where: { trackerId } });
    const completedCount = allItems.filter((i) => i.isCompleted).length;
    const progressPercentage = Math.round((completedCount / allItems.length) * 100);

    const updatedTracker = await prisma.applicationTracker.update({
      where: { id: trackerId },
      data: { progressPercentage },
      include: {
        scholarship: true,
        checklistItems: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({ tracker: updatedTracker });
  } catch (error) {
    console.error("Add checklist item error:", error);
    return NextResponse.json({ error: "Failed to add checklist item" }, { status: 500 });
  }
}
