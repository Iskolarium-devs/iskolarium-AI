import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const DEFAULT_CHECKLIST_REQUIREMENTS = [
  "Certificate of Registration / Enrollment",
  "Certified True Copy of Grades / Transcript (TOR)",
  "Certificate of Good Moral Character",
  "Income Tax Return (ITR) or Certificate of Indigency",
  "Completed Application Form & 2x2 ID Photo",
];

// GET /api/trackers - List student's tracked applications + direct application statuses
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [trackers, applications] = await Promise.all([
      prisma.applicationTracker.findMany({
        where: { userId: user.id },
        include: {
          scholarship: {
            select: {
              id: true,
              title: true,
              provider: true,
              deadlineDate: true,
              awardAmount: true,
              applicationLink: true,
              applicationMode: true,
              requiredDocuments: true,
              customQuestions: true,
              linkedGroupId: true,
              linkedGroup: {
                select: {
                  id: true,
                  name: true,
                  inviteCode: true,
                },
              },
            },
          },
          checklistItems: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.application.findMany({
        where: { studentId: user.id },
        include: {
          scholarship: {
            select: {
              id: true,
              title: true,
              provider: true,
              deadlineDate: true,
              awardAmount: true,
              applicationLink: true,
              applicationMode: true,
              requiredDocuments: true,
              customQuestions: true,
              linkedGroupId: true,
              linkedGroup: {
                select: {
                  id: true,
                  name: true,
                  inviteCode: true,
                },
              },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const appByScholarshipId = new Map(
      applications.map((app) => [app.scholarshipId, app])
    );

    const enrichedTrackers = trackers.map((t) => ({
      ...t,
      application: appByScholarshipId.get(t.scholarshipId) ?? null,
    }));

    // Ensure any direct Application that doesn't have an ApplicationTracker row still appears
    const trackedScholarshipIds = new Set(trackers.map((t) => t.scholarshipId));
    for (const app of applications) {
      if (!trackedScholarshipIds.has(app.scholarshipId)) {
        enrichedTrackers.unshift({
          id: `app-${app.id}`,
          userId: user.id,
          scholarshipId: app.scholarshipId,
          status: "SUBMITTED",
          progressPercentage: 100.0,
          createdAt: app.createdAt,
          updatedAt: app.updatedAt,
          scholarship: app.scholarship,
          checklistItems: [],
          application: app,
        });
      }
    }

    return NextResponse.json({ trackers: enrichedTrackers });
  } catch (error) {
    console.error("List trackers error:", error);
    return NextResponse.json({ error: "Failed to fetch tracked applications" }, { status: 500 });
  }
}

// POST /api/trackers - Start tracking a scholarship
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { scholarshipId, customChecklist } = await req.json();
    if (!scholarshipId) {
      return NextResponse.json({ error: "Scholarship ID is required" }, { status: 400 });
    }

    // Verify scholarship exists
    const scholarship = await prisma.scholarship.findUnique({
      where: { id: scholarshipId },
    });
    if (!scholarship) {
      return NextResponse.json({ error: "Scholarship not found" }, { status: 404 });
    }

    // Check if already tracking
    const existing = await prisma.applicationTracker.findUnique({
      where: {
        userId_scholarshipId: {
          userId: user.id,
          scholarshipId,
        },
      },
      include: { checklistItems: true },
    });

    if (existing) {
      return NextResponse.json({ tracker: existing, message: "Already tracking" });
    }

    const itemsToCreate = Array.isArray(customChecklist) && customChecklist.length > 0
      ? customChecklist
      : DEFAULT_CHECKLIST_REQUIREMENTS;

    const tracker = await prisma.applicationTracker.create({
      data: {
        userId: user.id,
        scholarshipId,
        status: "IN_PROGRESS",
        progressPercentage: 0.0,
        checklistItems: {
          create: itemsToCreate.map((title: string) => ({
            title,
            isCompleted: false,
          })),
        },
      },
      include: {
        scholarship: true,
        checklistItems: true,
      },
    });

    // Create automatic reminder(s) if deadline is present (7d/3d/24h for Early-Bird Alert holders)
    if (scholarship.deadlineDate) {
      const account = await prisma.userAccount.findUnique({
        where: { id: user.id },
        select: { hasEarlyAlerts: true },
      });
      const deadline = new Date(scholarship.deadlineDate);
      const offsets = account?.hasEarlyAlerts
        ? [
            { days: 7, label: "7 days left" },
            { days: 3, label: "3 days left" },
            { days: 1, label: "24 hours left" },
          ]
        : [{ days: 3, label: "3 days left" }];

      for (const offset of offsets) {
        const reminderDate = new Date(deadline);
        reminderDate.setDate(reminderDate.getDate() - offset.days);
        await prisma.reminder.create({
          data: {
            userId: user.id,
            scholarshipId,
            notificationDate: reminderDate,
            message: `${offset.label} before the ${scholarship.title} deadline (${deadline.toLocaleDateString()}).`,
          },
        });
      }
    }

    return NextResponse.json({ tracker }, { status: 201 });
  } catch (error) {
    console.error("Create tracker error:", error);
    return NextResponse.json({ error: "Failed to track scholarship" }, { status: 500 });
  }
}
