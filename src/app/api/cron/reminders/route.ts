import { sendTransactionalEmail } from "@/lib/email";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/cron/reminders - Triggered by scheduled cron or test runner
// Checks scholarships with upcoming deadlines, generates or flags reminders as triggered
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    // Optional secret key for securing production cron invocations
    const authHeader = req.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Optional query param date override for verification/testing
    const testDateParam = searchParams.get("testDate");
    const currentDate = testDateParam ? new Date(testDateParam) : new Date();

    // 1. Fetch pending reminders due on or before currentDate
    const dueReminders = await prisma.reminder.findMany({
      where: {
        isSent: false,
        notificationDate: { lte: currentDate },
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        scholarship: { select: { id: true, title: true, deadlineDate: true } },
      },
    });

    const processed = [];

    for (const reminder of dueReminders) {
      // Mark reminder as sent
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: {
          isSent: true,
          sentAt: new Date(),
        },
      });
      await prisma.notification.create({
        data: {
          userId: reminder.user.id,
          type: "DEADLINE_REMINDER",
          title: `Deadline Reminder: ${reminder.scholarship.title}`,
          message: reminder.message,
          linkUrl: "/trackers",
        },
      });
      await sendTransactionalEmail({
        to: reminder.user.email,
        subject: `Iskolarium Deadline Reminder: ${reminder.scholarship.title}`,
        text: `Hi ${reminder.user.name},\n\n${reminder.message}`,
        html: `<p>Hi <strong>${reminder.user.name}</strong>,</p><p>${reminder.message}</p>`,
      });

      processed.push({
        id: reminder.id,
        recipientEmail: reminder.user.email,
        scholarshipTitle: reminder.scholarship.title,
        message: reminder.message,
        notificationDate: reminder.notificationDate,
      });
    }

    return NextResponse.json({
      success: true,
      currentDate: currentDate.toISOString(),
      remindersTriggered: processed.length,
      processed,
    });
  } catch (error) {
    console.error("Cron reminders error:", error);
    return NextResponse.json({ error: "Failed to process reminders" }, { status: 500 });
  }
}
