import { sendTransactionalEmail } from "@/lib/email";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { APPLICATION_STATUSES, parseJsonStringArray } from "@/lib/gatekeeper";

type Params = { params: Promise<{ applicationId: string }> };

// PATCH /api/provider/applications/[applicationId]
export async function PATCH(req: Request, { params }: Params) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "PROVIDER") {
      return NextResponse.json(
        { error: "Provider account required." },
        { status: 403 }
      );
    }

    const { applicationId } = await params;
    const existing = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        scholarship: {
          select: {
            id: true,
            title: true,
            providerUserId: true,
            linkedGroupId: true,
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    if (existing.scholarship.providerUserId !== sessionUser.id) {
      return NextResponse.json(
        { error: "You do not have permission to evaluate this application." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const nextStatus =
      typeof body?.status === "string"
        ? body.status.trim().toUpperCase()
        : existing.status;

    if (!(APPLICATION_STATUSES as readonly string[]).includes(nextStatus)) {
      return NextResponse.json(
        { error: "Invalid application status." },
        { status: 400 }
      );
    }

    const feedbackComment =
      body?.feedbackComment !== undefined
        ? typeof body.feedbackComment === "string"
          ? body.feedbackComment.trim() || null
          : null
        : existing.feedbackComment;

    const internalNotes =
      body?.internalNotes !== undefined
        ? typeof body.internalNotes === "string"
          ? body.internalNotes.trim() || null
          : null
        : existing.internalNotes;

    if (nextStatus === "NEEDS_REVISION" && !feedbackComment) {
      return NextResponse.json(
        {
          error:
            "A student feedback comment is required when setting status to NEEDS_REVISION.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          feedbackComment,
          internalNotes,
        },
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
      });

      let enrolledGroupId: string | null = null;

      if (nextStatus === "ACCEPTED" && existing.scholarship.linkedGroupId) {
        const linkedGroup = await tx.announcementGroup.findUnique({
          where: { id: existing.scholarship.linkedGroupId },
          select: { id: true },
        });

        if (linkedGroup) {
          await tx.groupMember.upsert({
            where: {
              groupId_userId: {
                groupId: linkedGroup.id,
                userId: existing.studentId,
              },
            },
            create: {
              groupId: linkedGroup.id,
              userId: existing.studentId,
              role: "MEMBER",
            },
            update: {},
          });
          enrolledGroupId = linkedGroup.id;
        }
      }

      const statusLabels: Record<string, string> = {
        SUBMITTED: "Submitted",
        UNDER_REVIEW: "Under Review",
        NEEDS_REVISION: "Needs Revision",
        ACCEPTED: "Accepted",
        REJECTED: "Not Selected",
      };
      const label = statusLabels[nextStatus] || nextStatus;
      const feedbackNote = feedbackComment ? ` Provider feedback: "${feedbackComment}"` : "";
      await tx.notification.create({
        data: {
          userId: existing.studentId,
          type: "APPLICATION_UPDATE",
          title: `Application ${label}: ${existing.scholarship.title}`,
          message: `Your application status is now ${label}.${feedbackNote}`,
          linkUrl: enrolledGroupId ? `/groups/${enrolledGroupId}` : "/trackers",
        },
      });

      return { updated, enrolledGroupId };
    });

    await sendTransactionalEmail({
      to: result.updated.student.email,
      subject: `Iskolarium Application Update (${nextStatus}): ${existing.scholarship.title}`,
      text: `Hi ${result.updated.student.name},\n\nYour application for "${existing.scholarship.title}" was updated to ${nextStatus}.${feedbackComment ? `\n\nFeedback: ${feedbackComment}` : ""}`,
      html: `<p>Hi <strong>${result.updated.student.name}</strong>,</p><p>Your application for <strong>${existing.scholarship.title}</strong> was updated to <strong>${nextStatus}</strong>.</p>${feedbackComment ? `<p><strong>Provider Feedback:</strong> ${feedbackComment}</p>` : ""}`,
    });

    return NextResponse.json({
      application: {
        ...result.updated,
        gateFailureReasons: parseJsonStringArray(result.updated.gateFailureReasons),
      },
      enrolledGroupId: result.enrolledGroupId,
    });
  } catch (error) {
    console.error("Evaluate application error:", error);
    return NextResponse.json(
      { error: "Failed to evaluate application." },
      { status: 500 }
    );
  }
}
