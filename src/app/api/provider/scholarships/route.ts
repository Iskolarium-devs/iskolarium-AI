import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireProvider, devError } from "@/lib/provider-auth";

// GET /api/provider/scholarships - List scholarships authored by this provider
export async function GET(req: Request) {
  const auth = await requireProvider();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get("status");

    const whereClause: Record<string, unknown> = { authorId: auth.userId };
    if (statusFilter === "PUBLISHED" || statusFilter === "DRAFT") {
      whereClause.status = statusFilter;
    }

    const scholarships = await prisma.scholarship.findMany({
      where: whereClause,
      include: {
        criteria: true,
        author: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      scholarships,
      total: scholarships.length ?? 0,
    });
  } catch (error) {
    console.error("Provider scholarships error:", error);
    return NextResponse.json(
      { error: "Failed to load provider scholarships", detail: devError(error) },
      { status: 500 }
    );
  }
}
