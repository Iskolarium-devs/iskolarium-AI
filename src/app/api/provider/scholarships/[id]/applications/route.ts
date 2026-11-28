import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { APPLICATION_STATUSES, parseJsonStringArray } from "@/lib/gatekeeper";

type Params = { params: Promise<{ id: string }> };

const PAGE_SIZE = 20;

// GET /api/provider/scholarships/[id]/applications
export async function GET(req: Request, { params }: Params) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "PROVIDER") {
      return NextResponse.json(
        { error: "Provider account required." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const scholarship = await prisma.scholarship.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        providerUserId: true,
        applicationMode: true,
        requiredDocuments: true,
        customQuestions: true,
        linkedGroupId: true,
        linkedGroup: {
          select: { id: true, name: true, inviteCode: true },
        },
      },
    });

    if (!scholarship) {
      return NextResponse.json({ error: "Scholarship not found." }, { status: 404 });
    }

    if (scholarship.providerUserId !== sessionUser.id) {
      return NextResponse.json(
        { error: "You do not have permission to view applications for this scholarship." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const gateParam = (searchParams.get("gate") || "ELIGIBLE").toUpperCase();
    const gate = gateParam === "FLAGGED" ? "FLAGGED" : "ELIGIBLE";
    const statusParam = (searchParams.get("status") || "ALL").toUpperCase();
    const statusFilter = (APPLICATION_STATUSES as readonly string[]).includes(statusParam)
      ? statusParam
      : "ALL";
    const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

    const whereClause = {
      scholarshipId: id,
      passedHardGates: gate === "ELIGIBLE",
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
    };

    const [
      applications,
      totalMatching,
      eligibleCount,
      flaggedCount,
      eligible90PlusCount,
      needsRevisionCount,
      acceptedCount,
      statusGroups,
    ] = await Promise.all([
      prisma.application.findMany({
        where: whereClause,
        include: {
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              studentProfile: {
                select: {
                  gwa: true,
                  university: true,
                  program: true,
                  city: true,
                  incomeBracket: true,
                },
              },
            },
          },
        },
        orderBy: [{ matchScoreSnapshot: "desc" }, { createdAt: "asc" }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.application.count({ where: whereClause }),
      prisma.application.count({
        where: { scholarshipId: id, passedHardGates: true },
      }),
      prisma.application.count({
        where: { scholarshipId: id, passedHardGates: false },
      }),
      prisma.application.count({
        where: {
          scholarshipId: id,
          passedHardGates: true,
          matchScoreSnapshot: { gte: 90 },
        },
      }),
      prisma.application.count({
        where: { scholarshipId: id, status: "NEEDS_REVISION" },
      }),
      prisma.application.count({
        where: { scholarshipId: id, status: "ACCEPTED" },
      }),
      prisma.application.groupBy({
        by: ["status"],
        where: { scholarshipId: id, passedHardGates: gate === "ELIGIBLE" },
        _count: { _all: true },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const s of APPLICATION_STATUSES) {
      statusCounts[s] = 0;
    }
    for (const row of statusGroups) {
      statusCounts[row.status] = row._count._all;
    }

    return NextResponse.json({
      scholarship: {
        ...scholarship,
        requiredDocuments: parseJsonStringArray(scholarship.requiredDocuments),
        customQuestions: parseJsonStringArray(scholarship.customQuestions),
      },
      applications: applications.map((app) => ({
        ...app,
        gateFailureReasons: parseJsonStringArray(app.gateFailureReasons),
      })),
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        totalMatching,
        totalPages: Math.max(1, Math.ceil(totalMatching / PAGE_SIZE)),
      },
      counts: {
        total: eligibleCount + flaggedCount,
        eligibleCount,
        flaggedCount,
        eligible90PlusCount,
        needsRevisionCount,
        acceptedCount,
        statusCounts,
      },
    });
  } catch (error) {
    console.error("Provider ATS applications GET error:", error);
    return NextResponse.json(
      { error: "Failed to load applications." },
      { status: 500 }
    );
  }
}
