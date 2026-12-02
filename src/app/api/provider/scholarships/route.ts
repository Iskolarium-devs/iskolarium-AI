import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isActiveAnnualPartner, parseJsonStringArray } from "@/lib/gatekeeper";

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "PROVIDER") {
      return NextResponse.json(
        { error: "Provider account required." },
        { status: 403 }
      );
    }

    const [providerAccount, scholarships, officialGroups] = await Promise.all([
      prisma.userAccount.findUnique({
        where: { id: user.id },
        select: {
          verificationStatus: true,
          providerTier: true,
          annualExpiresAt: true,
          campaignCredits: true,
        },
      }),
      prisma.scholarship.findMany({
        where: { providerUserId: user.id },
        include: {
          criteria: true,
          linkedGroup: {
            select: { id: true, name: true },
          },
          _count: { select: { trackers: true, reminders: true, applications: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.announcementGroup.findMany({
        where: { creatorId: user.id },
        select: { id: true, name: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      scholarships,
      verificationStatus: providerAccount?.verificationStatus ?? user.verificationStatus,
      providerTier: providerAccount?.providerTier ?? "FREE",
      annualExpiresAt: providerAccount?.annualExpiresAt ?? null,
      campaignCredits: providerAccount?.campaignCredits ?? 0,
      officialGroups,
    });
  } catch (error) {
    console.error("Provider scholarships GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch provider scholarships." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "PROVIDER") {
      return NextResponse.json(
        { error: "Provider account required." },
        { status: 403 }
      );
    }

    const providerAccount = await prisma.userAccount.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        name: true,
        organizationName: true,
        officialWebsiteUrl: true,
        verificationStatus: true,
        providerTier: true,
        annualExpiresAt: true,
        campaignCredits: true,
      },
    });

    if (!providerAccount) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const body = await req.json();
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const description =
      typeof body?.description === "string" ? body.description.trim() : "";
    const applicationMode =
      body?.applicationMode === "DIRECT_IN_APP" ? "DIRECT_IN_APP" : "EXTERNAL_URL";
    const rawApplicationLink =
      typeof body?.applicationLink === "string" ? body.applicationLink.trim() : "";
    const applicationLink =
      rawApplicationLink ||
      (applicationMode === "DIRECT_IN_APP"
        ? providerAccount.officialWebsiteUrl || "https://iskolarium.ph/direct-apply"
        : "");
    const awardAmount =
      typeof body?.awardAmount === "string" ? body.awardAmount.trim() : "";
    const sourceUrl =
      typeof body?.sourceUrl === "string" ? body.sourceUrl.trim() : "";
    const deadlineRaw =
      typeof body?.deadlineDate === "string" ? body.deadlineDate.trim() : "";
    const requestedStatus =
      typeof body?.status === "string" ? body.status.trim().toUpperCase() : "PUBLISHED";

    const rawBenefitType = typeof body?.benefitType === "string" ? body.benefitType.trim().toUpperCase() : "BOTH";
    const benefitType = ["CASH_ALLOWANCE", "TUITION_DISCOUNT", "BOTH"].includes(rawBenefitType) ? rawBenefitType : "BOTH";
    const rawInstitutionType = typeof body?.institutionType === "string" ? body.institutionType.trim().toUpperCase() : "GENERAL";
    const institutionType = ["SCHOOL", "GOVERNMENT", "NGO", "CORPORATE", "GENERAL"].includes(rawInstitutionType) ? rawInstitutionType : "GENERAL";
    const schoolName = typeof body?.schoolName === "string" && body.schoolName.trim() ? body.schoolName.trim() : null;
    const isSponsored = Boolean(body?.isSponsored);
    const sponsorTagline = typeof body?.sponsorTagline === "string" && body.sponsorTagline.trim() ? body.sponsorTagline.trim().slice(0, 140) : null;
    let sponsoredUntil: Date | null = null;
    if (body?.sponsoredUntil) {
      const rawUntil = String(body.sponsoredUntil).trim();
      const parsedUntil = new Date(/^\d{4}-\d{2}-\d{2}$/.test(rawUntil) ? `${rawUntil}T23:59:59.999Z` : rawUntil);
      if (!Number.isNaN(parsedUntil.getTime())) sponsoredUntil = parsedUntil;
    }
    const requiredDocuments = parseJsonStringArray(body?.requiredDocuments).slice(0, 10);
    const customQuestions = parseJsonStringArray(body?.customQuestions).slice(0, 3);
    const autoCreateGc = Boolean(body?.autoCreateGc);
    const requestedLinkedGroupId =
      typeof body?.linkedGroupId === "string" && body.linkedGroupId.trim()
        ? body.linkedGroupId.trim()
        : null;

    if (title.length < 3 || title.length > 140) {
      return NextResponse.json(
        { error: "Title must be between 3 and 140 characters." },
        { status: 400 }
      );
    }
    if (description.length < 10) {
      return NextResponse.json(
        { error: "Please provide a clear description (at least 10 characters)." },
        { status: 400 }
      );
    }
    if (!applicationLink || !isValidHttpUrl(applicationLink)) {
      return NextResponse.json(
        { error: "Please enter a valid application link starting with https:// or http://." },
        { status: 400 }
      );
    }
    if (sourceUrl && !isValidHttpUrl(sourceUrl)) {
      return NextResponse.json(
        { error: "Source URL must start with https:// or http://." },
        { status: 400 }
      );
    }

    let deadlineDate: Date | null = null;
    if (deadlineRaw) {
      const parsedDate = new Date(deadlineRaw);
      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          { error: "Invalid deadline date format." },
          { status: 400 }
        );
      }
      deadlineDate = parsedDate;
    }

    const isVerified = providerAccount.verificationStatus === "VERIFIED";
    const isAnnual = isActiveAnnualPartner(providerAccount);

    if (applicationMode === "DIRECT_IN_APP") {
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

    if (requestedLinkedGroupId && !autoCreateGc) {
      const group = await prisma.announcementGroup.findUnique({
        where: { id: requestedLinkedGroupId },
        select: { id: true, creatorId: true },
      });
      if (!group || group.creatorId !== providerAccount.id) {
        return NextResponse.json(
          { error: "Selected Official Scholar GC does not belong to your account." },
          { status: 403 }
        );
      }
    }

    const resolvedStatus =
      isVerified && requestedStatus === "PUBLISHED" ? "PUBLISHED" : "DRAFT";

    const rawCriteria = body?.criteria ?? {};
    const parsedMinGwa =
      rawCriteria.minGwa !== undefined &&
      rawCriteria.minGwa !== null &&
      String(rawCriteria.minGwa).trim() !== ""
        ? parseFloat(String(rawCriteria.minGwa))
        : null;

    if (parsedMinGwa !== null && (Number.isNaN(parsedMinGwa) || parsedMinGwa < 1 || parsedMinGwa > 100)) {
      return NextResponse.json(
        { error: "Minimum GWA must be a valid number between 1.00 and 5.00 (or 100-point scale)." },
        { status: 400 }
      );
    }

    const providerLabel =
      (typeof body?.provider === "string" && body.provider.trim()) ||
      providerAccount.organizationName ||
      providerAccount.name;

    const scholarship = await prisma.$transaction(async (tx) => {
      if (applicationMode === "DIRECT_IN_APP" && !isAnnual) {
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

      let finalLinkedGroupId = requestedLinkedGroupId;
      if (applicationMode === "DIRECT_IN_APP" && autoCreateGc) {
        const gcName = `${title.slice(0, 62)} Scholars`;
        const inviteCode = Array.from({ length: 8 }, () =>
          "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]
        ).join("");
        const createdGroup = await tx.announcementGroup.create({
          data: {
            name: gcName,
            description: `Official Scholar GC for accepted ${title} recipients (${providerLabel}).`.slice(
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
        finalLinkedGroupId = createdGroup.id;
      }

      return tx.scholarship.create({
        data: {
          title,
          provider: providerLabel,
          description,
          awardAmount: awardAmount || null,
          benefitType,
          institutionType,
          schoolName,
          isSponsored: isVerified && isSponsored,
          sponsoredUntil: isVerified && isSponsored ? sponsoredUntil : null,
          sponsorTagline: isVerified && isSponsored ? sponsorTagline : null,
          deadlineDate,
          applicationLink,
          sourceUrl: sourceUrl || null,
          status: resolvedStatus,
          authorId: providerAccount.id,
          providerUserId: providerAccount.id,
          isArchived: false,
          applicationMode,
          requiredDocuments:
            applicationMode === "DIRECT_IN_APP" ? requiredDocuments : [],
          customQuestions:
            applicationMode === "DIRECT_IN_APP" ? customQuestions : [],
          linkedGroupId:
            applicationMode === "DIRECT_IN_APP" ? finalLinkedGroupId : null,
          criteria: {
            create: {
              minGwa: parsedMinGwa,
              targetUniversity:
                typeof rawCriteria.targetUniversity === "string" &&
                rawCriteria.targetUniversity.trim()
                  ? rawCriteria.targetUniversity.trim()
                  : null,
              targetProgram:
                typeof rawCriteria.targetProgram === "string" &&
                rawCriteria.targetProgram.trim()
                  ? rawCriteria.targetProgram.trim()
                  : null,
              targetCity:
                typeof rawCriteria.targetCity === "string" &&
                rawCriteria.targetCity.trim()
                  ? rawCriteria.targetCity.trim()
                  : null,
              maxIncomeBracket:
                typeof rawCriteria.maxIncomeBracket === "string" &&
                rawCriteria.maxIncomeBracket.trim()
                  ? rawCriteria.maxIncomeBracket.trim()
                  : null,
              sourceUrl: sourceUrl || null,
            },
          },
        },
        include: {
          criteria: true,
          linkedGroup: { select: { id: true, name: true } },
          _count: { select: { trackers: true, reminders: true, applications: true } },
        },
      });
    });

    return NextResponse.json(
      {
        scholarship,
        publishedLive: resolvedStatus === "PUBLISHED",
      },
      { status: 201 }
    );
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
    console.error("Provider create scholarship error:", error);
    return NextResponse.json(
      { error: "Failed to create scholarship." },
      { status: 500 }
    );
  }
}
