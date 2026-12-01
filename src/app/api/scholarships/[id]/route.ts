import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getCurrentUser();

    const scholarship = await prisma.scholarship.findUnique({
      where: { id },
      include: {
        criteria: true,
        author: { select: { id: true, name: true, email: true } },
      },
    });

    if (!scholarship) {
      return NextResponse.json({ error: "Scholarship not found" }, { status: 404 });
    }

    if (scholarship.status === "DRAFT" && user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    return NextResponse.json({ scholarship });
  } catch (error) {
    console.error("Get scholarship error:", error);
    return NextResponse.json({ error: "Failed to fetch scholarship" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const {
      title,
      provider,
      description,
      awardAmount,
      deadlineDate,
      applicationLink,
      status,
      criteria,
    } = body;

    const existing = await prisma.scholarship.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Scholarship not found" }, { status: 404 });
    }

    const isFirstApproval =
      existing.status !== "PUBLISHED" &&
      status === "PUBLISHED" &&
      existing.submissionSource === "STUDENT_TIP";

    const updated = await prisma.$transaction(async (tx) => {
      const schol = await tx.scholarship.update({
        where: { id },
        data: {
          ...(title !== undefined && { title }),
          ...(provider !== undefined && { provider }),
          ...(description !== undefined && { description }),
          ...(awardAmount !== undefined && { awardAmount }),
          ...(deadlineDate !== undefined && {
            deadlineDate: deadlineDate ? new Date(deadlineDate) : null,
          }),
          ...(applicationLink !== undefined && {
            applicationLink:
              typeof applicationLink === "string" &&
              /^(none|null|n\/a)$/i.test(applicationLink.trim())
                ? ""
                : applicationLink.trim(),
          }),
          ...(status !== undefined && { status }),
          ...(criteria && {
            criteria: {
              upsert: {
                create: {
                  minGwa: criteria.minGwa ? parseFloat(criteria.minGwa) : null,
                  targetUniversity: criteria.targetUniversity || null,
                  targetProgram: criteria.targetProgram || null,
                  targetCity: criteria.targetCity || null,
                  maxIncomeBracket: criteria.maxIncomeBracket || null,
                },
                update: {
                  minGwa: criteria.minGwa ? parseFloat(criteria.minGwa) : null,
                  targetUniversity: criteria.targetUniversity || null,
                  targetProgram: criteria.targetProgram || null,
                  targetCity: criteria.targetCity || null,
                  maxIncomeBracket: criteria.maxIncomeBracket || null,
                },
              },
            },
          }),
        },
        include: { criteria: true },
      });

      if (isFirstApproval) {
        await tx.userAccount.update({
          where: { id: existing.authorId },
          data: { scoutPoints: { increment: 50 } },
        });
        await tx.pointTransaction.upsert({
          where: {
            userId_refId: { userId: existing.authorId, refId: existing.id },
          },
          create: {
            userId: existing.authorId,
            amount: 50,
            reason: `Approved scholarship tip: ${schol.title}`,
            refId: existing.id,
          },
          update: {},
        });
        await tx.notification.create({
          data: {
            userId: existing.authorId,
            type: "POINTS_AWARDED",
            title: "+50 Iskolar Scout Points Earned!",
            message: `Your scholarship tip "${schol.title}" was verified and published. Redeem your points in the Rewards Store!`,
            linkUrl: "/rewards",
          },
        });
      }

      return schol;
    });

    return NextResponse.json({
      scholarship: updated,
      scoutPointsAwarded: isFirstApproval ? 50 : 0,
    });
  } catch (error) {
    console.error("Update scholarship error:", error);
    return NextResponse.json({ error: "Failed to update scholarship" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { id } = await params;
    await prisma.scholarship.delete({ where: { id } });

    return NextResponse.json({ success: true, message: "Scholarship deleted" });
  } catch (error) {
    console.error("Delete scholarship error:", error);
    return NextResponse.json({ error: "Failed to delete scholarship" }, { status: 500 });
  }
}
