import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get("status");

    const whereClause: Record<string, unknown> = {};
    if (user?.role === "ADMIN") {
      if (statusFilter) {
        whereClause.status = statusFilter;
      }
    } else {
      // Non-admins or unauthenticated users can only see published, non-archived scholarships
      whereClause.status = "PUBLISHED";
      whereClause.isArchived = false;
    }

    const scholarships = await prisma.scholarship.findMany({
      where: whereClause,
      include: {
        criteria: true,
        author: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ scholarships });
  } catch (error) {
    console.error("List scholarships error:", error);
    return NextResponse.json(
      { error: "Failed to fetch scholarships", detail: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
    }

    const body = await req.json();
    const {
      title,
      provider,
      description,
      awardAmount,
      deadlineDate,
      applicationLink,
      status, // "DRAFT" | "PUBLISHED"
      criteria, // { minGwa, targetUniversity, targetProgram, targetCity, maxIncomeBracket }
    } = body;

    if (!title || !provider || !description || !applicationLink) {
      return NextResponse.json(
        { error: "Title, provider, description, and applicationLink are required." },
        { status: 400 }
      );
    }

    const scholarship = await prisma.scholarship.create({
      data: {
        title,
        provider,
        description,
        awardAmount: awardAmount || null,
        deadlineDate: deadlineDate ? new Date(deadlineDate) : null,
        applicationLink,
        status: status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
        authorId: user.id,
        criteria: criteria
          ? {
              create: {
                minGwa: criteria.minGwa ? parseFloat(criteria.minGwa) : null,
                targetUniversity: criteria.targetUniversity || null,
                targetProgram: criteria.targetProgram || null,
                targetCity: criteria.targetCity || null,
                maxIncomeBracket: criteria.maxIncomeBracket || null,
              },
            }
        : undefined,
      },
      include: {
        criteria: true,
      },
    });

    return NextResponse.json({ scholarship }, { status: 201 });
  } catch (error) {
    console.error("Create scholarship error:", error);
    return NextResponse.json(
      { error: "Failed to create scholarship", detail: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}