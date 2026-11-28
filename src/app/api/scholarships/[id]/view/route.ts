import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/scholarships/[id]/view — increment view count for published grants
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const updated = await prisma.scholarship.updateMany({
      where: {
        id,
        status: "PUBLISHED",
        isArchived: false,
      },
      data: {
        viewsCount: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ tracked: false }, { status: 404 });
    }

    return NextResponse.json({ tracked: true });
  } catch (error) {
    console.error("Track scholarship view error:", error);
    return NextResponse.json({ error: "Failed to track view" }, { status: 500 });
  }
}
