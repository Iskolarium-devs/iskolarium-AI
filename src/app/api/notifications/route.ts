import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { sendTransactionalEmail } from "@/lib/email";

// GET /api/notifications — fetch notifications + auto-dispatch due reminders for current user
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const dueReminders = await prisma.reminder.findMany({
      where: { userId: user.id, isSent: false, notificationDate: { lte: now } },
      include: { scholarship: { select: { id: true, title: true, deadlineDate: true } } },
    });

    for (const r of dueReminders) {
      await prisma.reminder.update({
        where: { id: r.id },
        data: { isSent: true, sentAt: now },
      });
      await prisma.notification.create({
        data: {
          userId: user.id,
          type: "DEADLINE_REMINDER",
          title: `Deadline Reminder: ${r.scholarship.title}`,
          message: r.message,
          linkUrl: "/trackers",
        },
      });
      await sendTransactionalEmail({
        to: user.email,
        subject: `Iskolarium Deadline Reminder: ${r.scholarship.title}`,
        text: `Hi ${user.name},\n\n${r.message}\n\nOpen your Document Trackers on Iskolarium to review your checklist before the deadline.`,
        html: `<p>Hi <strong>${user.name}</strong>,</p><p>${r.message}</p><p>Open your <strong>Document Trackers</strong> on Iskolarium to review your requirements before the deadline.</p>`,
      });
    }

    const [notifications, unreadCount, account] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      }),
      prisma.userAccount.findUnique({
        where: { id: user.id },
        select: { scoutPoints: true, activeBadge: true, hasEarlyAlerts: true, pinCredits: true },
      }),
    ]);

    return NextResponse.json({
      notifications,
      unreadCount,
      scoutPoints: account?.scoutPoints ?? 0,
      activeBadge: account?.activeBadge ?? null,
      hasEarlyAlerts: account?.hasEarlyAlerts ?? false,
      pinCredits: account?.pinCredits ?? 0,
    });
  } catch (error) {
    console.error("Fetch notifications error:", error);
    return NextResponse.json({ error: "Failed to fetch notifications" }, { status: 500 });
  }
}

// PATCH /api/notifications — mark one or all notifications as read
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    if (body.markAllRead) {
      await prisma.notification.updateMany({
        where: { userId: user.id, isRead: false },
        data: { isRead: true },
      });
    } else if (typeof body.id === "string") {
      await prisma.notification.updateMany({
        where: { id: body.id, userId: user.id },
        data: { isRead: true },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update notifications error:", error);
    return NextResponse.json({ error: "Failed to update notifications" }, { status: 500 });
  }
}
