import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// PATCH /api/trackers/[id]/checklist/[itemId] - Toggle checklist item & update progress
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: trackerId, itemId } = await params;
    const body = await req.json();
    const { isCompleted } = body;

    // Verify ownership of tracker
    const tracker = await prisma.applicationTracker.findUnique({
      where: { id: trackerId },
      include: { checklistItems: true },
    });

    if (!tracker || tracker.userId !== user.id) {
      return NextResponse.json({ error: "Tracker not found or forbidden" }, { status: 404 });
    }

    // Update the item
    await prisma.checklistItem.update({
      where: { id: itemId },
      data: { isCompleted: Boolean(isCompleted) },
    });

    // Re-fetch all items for accurate percentage calculation
    const allItems = await prisma.checklistItem.findMany({
      where: { trackerId },
    });

    const total = allItems.length;
    const completedCount = allItems.filter((item) => item.isCompleted).length;
    const calculatedPercentage = total === 0 ? 0 : Math.round((completedCount / total) * 100);

    const updatedTracker = await prisma.applicationTracker.update({
      where: { id: trackerId },
      data: {
        progressPercentage: calculatedPercentage,
        status: calculatedPercentage === 100 ? "SUBMITTED" : "IN_PROGRESS",
      },
      include: {
        scholarship: true,
        checklistItems: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({
      tracker: updatedTracker,
      progressPercentage: calculatedPercentage,
    });
  } catch (error) {
    console.error("Update checklist item error:", error);
    return NextResponse.json({ error: "Failed to update checklist item" }, { status: 500 });
  }
}
