import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isActiveAnnualPartner, parseJsonStringArray } from "@/lib/gatekeeper";

type Params = { params: Promise<{ id: string }> };

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "PROVIDER") {
      return NextResponse.json(
        { error: "Provider account required." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const existing = await prisma.scholarship.findUnique({
      where: { id },
      include: { criteria: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Scholarship not found." }, { status: 404 });
    }

    if (existing.providerUserId !== sessionUser.id) {
      return NextResponse.json(
        { error: "You do not have permission to edit this scholarship." },
        { status: 403 }
      );
    }

    const providerAccount = await prisma.userAccount.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        verificationStatus: true,
        organizationName: true,
        officialWebsiteUrl: true,
        name: true,
        providerTier: true,
        annualExpiresAt: true,
        campaignCredits: true,
      },
    });

    if (!providerAccount) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const isVerified = providerAccount.verificationStatus === "VERIFIED";
    const isAnnual = isActiveAnnualPartner(providerAccount);

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    const nextMode =
      body.applicationMode === "DIRECT_IN_APP"
        ? "DIRECT_IN_APP"
        : body.applicationMode === "EXTERNAL_URL"
          ? "EXTERNAL_URL"
          : existing.applicationMode;

    const enablingDirectApply =
      existing.applicationMode !== "DIRECT_IN_APP" && nextMode === "DIRECT_IN_APP";

    if (enablingDirectApply) {
      if (!isVerified) {
        return NextResponse.json(
          {
            error:
              "Your organization must be VERIFIED before enabling Direct In-App Applications.",
          },
          { status: 403 }
        );
      }
      if (!isAnnual && providerAccount.campaignCredits < 1) {
        return NextResponse.json(
          {
            error:
              "Direct In-App Applications require 1 Campaign Credit or an Annual Partner subscription.",
            code: "INSUFFICIENT_CREDITS",
          },
          { status: 402 }
        );
      }
    }

    if (body.applicationMode !== undefined) {
      updateData.applicationMode = nextMode;
    }

    if (body.requiredDocuments !== undefined) {
      updateData.requiredDocuments = parseJsonStringArray(body.requiredDocuments).slice(0, 10);
    }

    if (body.customQuestions !== undefined) {
      updateData.customQuestions = parseJsonStringArray(body.customQuestions).slice(0, 3);
    }

    const autoCreateGc = Boolean(body.autoCreateGc);
    if (!autoCreateGc && body.linkedGroupId !== undefined) {
      const requestedGroupId =
        typeof body.linkedGroupId === "string" && body.linkedGroupId.trim()
          ? body.linkedGroupId.trim()
          : null;
      if (requestedGroupId) {
        const group = await prisma.announcementGroup.findUnique({
          where: { id: requestedGroupId },
          select: { id: true, creatorId: true },
        });
        if (!group || group.creatorId !== providerAccount.id) {
          return NextResponse.json(
            { error: "Selected Official Scholar GC does not belong to your account." },
            { status: 403 }
          );
        }
      }
      updateData.linkedGroupId = requestedGroupId;
    }

    if (body.title !== undefined) {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (title.length < 3 || title.length > 140) {
        return NextResponse.json(
          { error: "Title must be between 3 and 140 characters." },
          { status: 400 }
        );
      }
      updateData.title = title;
    }

    if (body.description !== undefined) {
      const description =
        typeof body.description === "string" ? body.description.trim() : "";
      if (description.length < 10) {
        return NextResponse.json(
          { error: "Description must be at least 10 characters." },
          { status: 400 }
        );
      }
      updateData.description = description;
    }

    if (body.applicationLink !== undefined) {
      const rawLink =
        typeof body.applicationLink === "string" ? body.applicationLink.trim() : "";
      const link =
        rawLink ||
        (nextMode === "DIRECT_IN_APP"
          ? providerAccount.officialWebsiteUrl || "https://iskolarium.ph/direct-apply"
          : "");
      if (!link || !isValidHttpUrl(link)) {
        return NextResponse.json(
          { error: "Application link must be a valid https:// or http:// URL." },
          { status: 400 }
        );
      }
      updateData.applicationLink = link;
    }

    if (body.benefitType !== undefined) {
      const bt = String(body.benefitType).trim().toUpperCase();
      if (["CASH_ALLOWANCE", "TUITION_DISCOUNT", "BOTH"].includes(bt)) {
        updateData.benefitType = bt;
      }
    }
    if (body.institutionType !== undefined) {
      const it = String(body.institutionType).trim().toUpperCase();
      if (["SCHOOL", "GOVERNMENT", "NGO", "CORPORATE", "GENERAL"].includes(it)) {
        updateData.institutionType = it;
      }
    }
    if (body.isSponsored !== undefined) {
      updateData.isSponsored = isVerified ? Boolean(body.isSponsored) : false;
    }
    if (body.sponsorTagline !== undefined) {
      updateData.sponsorTagline =
        typeof body.sponsorTagline === "string" && body.sponsorTagline.trim()
          ? body.sponsorTagline.trim().slice(0, 140)
          : null;
    }
    if (body.sponsoredUntil !== undefined) {
      if (!body.sponsoredUntil) {
        updateData.sponsoredUntil = null;
      } else {
        const rawUntil = String(body.sponsoredUntil).trim();
        const parsedUntil = new Date(/^\d{4}-\d{2}-\d{2}$/.test(rawUntil) ? `${rawUntil}T23:59:59.999Z` : rawUntil);
        if (!Number.isNaN(parsedUntil.getTime())) {
          updateData.sponsoredUntil = parsedUntil;
        }
      }
    }
    if (body.schoolName !== undefined) {
      updateData.schoolName =
        typeof body.schoolName === "string" && body.schoolName.trim()
          ? body.schoolName.trim()
          : null;
    }

    if (body.awardAmount !== undefined) {
      updateData.awardAmount =
        typeof body.awardAmount === "string" && body.awardAmount.trim()
          ? body.awardAmount.trim()
          : null;
    }

    if (body.sourceUrl !== undefined) {
      const src = typeof body.sourceUrl === "string" ? body.sourceUrl.trim() : "";
      if (src && !isValidHttpUrl(src)) {
        return NextResponse.json(
          { error: "Source URL must start with https:// or http://." },
          { status: 400 }
        );
      }
      updateData.sourceUrl = src || null;
    }

    if (body.deadlineDate !== undefined) {
      if (!body.deadlineDate) {
        updateData.deadlineDate = null;
      } else {
        const rawDate = String(body.deadlineDate).trim();
        const normalizedInput = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
          ? `${rawDate}T23:59:59.999Z`
          : rawDate;
        const parsed = new Date(normalizedInput);
        if (Number.isNaN(parsed.getTime())) {
          return NextResponse.json(
            { error: "Invalid deadline date." },
            { status: 400 }
          );
        }
        updateData.deadlineDate = parsed;
      }
    }

    if (body.isArchived !== undefined) {
      updateData.isArchived = Boolean(body.isArchived);
    }

    if (body.status !== undefined) {
      const requestedStatus = String(body.status).trim().toUpperCase();
      if (requestedStatus === "PUBLISHED") {
        if (!isVerified) {
          return NextResponse.json(
            {
              error:
                "Your organization must be VERIFIED before publishing grants live.",
            },
            { status: 403 }
          );
        }
        updateData.status = "PUBLISHED";
      } else if (requestedStatus === "DRAFT") {
        updateData.status = "DRAFT";
      }
    } else if (isVerified && !existing.isArchived && body.title !== undefined && existing.status === "PUBLISHED") {
      updateData.status = "PUBLISHED";
    }

    if (body.criteria) {
      const c = body.criteria;
      const minGwa =
        c.minGwa !== undefined && c.minGwa !== null && String(c.minGwa).trim() !== ""
          ? parseFloat(String(c.minGwa))
          : null;
      if (minGwa !== null && (Number.isNaN(minGwa) || minGwa < 1 || minGwa > 100)) {
        return NextResponse.json(
          { error: "Minimum GWA must be a valid number." },
          { status: 400 }
        );
      }

      const criteriaPayload = {
        minGwa,
        targetUniversity:
          typeof c.targetUniversity === "string" && c.targetUniversity.trim()
            ? c.targetUniversity.trim()
            : null,
        targetProgram:
          typeof c.targetProgram === "string" && c.targetProgram.trim()
            ? c.targetProgram.trim()
            : null,
        targetCity:
          typeof c.targetCity === "string" && c.targetCity.trim()
            ? c.targetCity.trim()
            : null,
        maxIncomeBracket:
          typeof c.maxIncomeBracket === "string" && c.maxIncomeBracket.trim()
            ? c.maxIncomeBracket.trim()
            : null,
        ...(body.sourceUrl !== undefined && {
          sourceUrl:
            typeof body.sourceUrl === "string" && body.sourceUrl.trim()
              ? body.sourceUrl.trim()
              : null,
        }),
      };

      updateData.criteria = {
        upsert: {
          create: criteriaPayload,
          update: criteriaPayload,
        },
      };
    }

    const scholarship = await prisma.$transaction(async (tx) => {
      if (enablingDirectApply && !isAnnual) {
        const deducted = await tx.userAccount.updateMany({
          where: {
            id: providerAccount.id,
            campaignCredits: { gte: 1 },
          },
          data: {
            campaignCredits: { decrement: 1 },
          },
        });
        if (deducted.count === 0) {
          throw new Error("INSUFFICIENT_CREDITS");
        }
      }

      if (nextMode === "DIRECT_IN_APP" && autoCreateGc) {
        const grantTitle =
          typeof updateData.title === "string" ? updateData.title : existing.title;
        const providerLabel =
          providerAccount.organizationName || providerAccount.name;
        const inviteCode = Array.from({ length: 8 }, () =>
          "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]
        ).join("");
        const createdGroup = await tx.announcementGroup.create({
          data: {
            name: `${grantTitle.slice(0, 62)} Scholars`,
            description: `Official Scholar GC for accepted ${grantTitle} recipients (${providerLabel}).`.slice(
              0,
              250
            ),
            category: "General",
            announcementOnly: true,
            isOfficialProvider: isVerified,
            inviteCode,
            creatorId: providerAccount.id,
            members: {
              create: {
                userId: providerAccount.id,
                role: "ADMIN",
              },
            },
          },
          select: { id: true },
        });
        updateData.linkedGroupId = createdGroup.id;
      }

      return tx.scholarship.update({
        where: { id },
        data: updateData,
        include: {
          criteria: true,
          linkedGroup: { select: { id: true, name: true } },
          _count: { select: { trackers: true, reminders: true, applications: true } },
        },
      });
    });

    return NextResponse.json({ scholarship });
  } catch (error) {
    if (error instanceof Error && error.message === "INSUFFICIENT_CREDITS") {
      return NextResponse.json(
        {
          error:
            "Direct In-App Applications require 1 Campaign Credit or an Annual Partner subscription.",
          code: "INSUFFICIENT_CREDITS",
        },
        { status: 402 }
      );
    }
    console.error("Provider update scholarship error:", error);
    return NextResponse.json(
      { error: "Failed to update scholarship." },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "PROVIDER") {
      return NextResponse.json(
        { error: "Provider account required." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const existing = await prisma.scholarship.findUnique({
      where: { id },
      select: { id: true, providerUserId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Scholarship not found." }, { status: 404 });
    }

    if (existing.providerUserId !== sessionUser.id) {
      return NextResponse.json(
        { error: "You do not have permission to delete this scholarship." },
        { status: 403 }
      );
    }

    await prisma.scholarship.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Provider delete scholarship error:", error);
    return NextResponse.json(
      { error: "Failed to delete scholarship." },
      { status: 500 }
    );
  }
}
