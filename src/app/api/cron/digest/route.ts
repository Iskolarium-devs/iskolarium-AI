import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { buildStudentDigest, type DigestScenario } from "@/lib/student-digest";
import { sendTransactionalEmail } from "@/lib/email";

const VALID_SCENARIOS = new Set<DigestScenario>([
  "recommended",
  "popular",
  "deadline",
  "new",
  "sponsored",
]);

export async function POST(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const isSelfTest = searchParams.get("self") === "true";
    const rawScenario = searchParams.get("scenario")?.toLowerCase() as DigestScenario | undefined;
    const forcedScenario = rawScenario && VALID_SCENARIOS.has(rawScenario) ? rawScenario : undefined;

    if (isSelfTest) {
      const user = await getCurrentUser();
      if (!user) {
        return NextResponse.json({ error: "Authentication required." }, { status: 401 });
      }
      const digest = await buildStudentDigest(user.id, forcedScenario);
      if (!digest) {
        return NextResponse.json({ error: "No active scholarships available for digest." }, { status: 404 });
      }
      const result = await sendTransactionalEmail({
        to: user.email,
        subject: digest.subject,
        html: digest.html,
        text: digest.text,
      });
      return NextResponse.json({
        ok: true,
        to: user.email,
        scenario: digest.scenario,
        scholarshipTitle: digest.scholarshipTitle,
        usedFallback: digest.usedFallback ?? false,
        ...result,
      });
    }

    const authHeader = req.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;
    const sessionUser = await getCurrentUser();
    const authorizedByCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
    const authorizedByAdmin = sessionUser?.role === "ADMIN";

    if (!authorizedByCron && !authorizedByAdmin) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const students = await prisma.userAccount.findMany({
      where: {
        role: "STUDENT",
        status: "ACTIVE",
        emailDigestEnabled: true,
      },
      select: { id: true, email: true },
    });

    let sentCount = 0;
    let skippedCount = 0;

    for (const student of students) {
      const digest = await buildStudentDigest(student.id, forcedScenario);
      if (!digest) {
        skippedCount++;
        continue;
      }
      const res = await sendTransactionalEmail({
        to: student.email,
        subject: digest.subject,
        html: digest.html,
        text: digest.text,
      });
      if (res.sent || res.provider === "console-fallback") {
        await prisma.userAccount.update({
          where: { id: student.id },
          data: { lastDigestSentAt: new Date() },
        });
        sentCount++;
      } else {
        skippedCount++;
      }
    }

    return NextResponse.json({
      ok: true,
      totalStudents: students.length,
      sentCount,
      skippedCount,
    });
  } catch (error) {
    console.error("Digest cron error:", error);
    return NextResponse.json({ error: "Failed to dispatch student digests." }, { status: 500 });
  }
}
