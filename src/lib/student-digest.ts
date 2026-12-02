import { prisma } from "@/lib/prisma";
import {
  calculateMatchScore,
  type ScholarshipInput,
  type StudentInput,
} from "@/lib/match-engine";

export type DigestScenario =
  | "recommended"
  | "popular"
  | "deadline"
  | "new"
  | "sponsored";

function normalizeIncomeTier(bracket?: string | null): "LOW" | "MIDDLE" | "HIGH" {
  if (!bracket) return "LOW";
  const u = bracket.toUpperCase();
  if (u.includes("LOW")) return "LOW";
  if (u.includes("MID")) return "MIDDLE";
  if (u.includes("HIGH")) return "HIGH";
  return "LOW";
}

function normalizeRequiredIncome(tier?: string | null): "LOW" | "MIDDLE" | "HIGH" | "ANY" {
  if (!tier) return "ANY";
  const u = tier.toUpperCase();
  if (u.includes("LOW")) return "LOW";
  if (u.includes("MID")) return "MIDDLE";
  if (u.includes("HIGH")) return "HIGH";
  return "ANY";
}

function formatDeadline(date: Date | null): string {
  if (!date) return "Open / Rolling";
  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getDaysLeft(date: Date | null, now: Date): number | null {
  if (!date) return null;
  const diffMs = date.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function truncateText(str: string, maxLen = 190): string {
  const clean = str.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + "...";
}

export interface StudentDigestPayload {
  scenario: DigestScenario;
  scholarshipId: string;
  scholarshipTitle: string;
  usedFallback?: boolean;
  subject: string;
  html: string;
  text: string;
}

interface Candidate {
  id: string;
  title: string;
  provider: string;
  description: string;
  awardAmount: string | null;
  deadlineDate: Date | null;
  applicationLink: string;
  createdAt: Date;
  viewsCount: number;
  isSponsored: boolean;
  sponsoredUntil: Date | null;
  sponsorTagline: string | null;
  matchScore: number;
  engagementScore: number;
  daysLeft: number | null;
  isTracked: boolean;
}

interface TemplateConfig {
  eyebrow: string;
  headerBg: string;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
  badgeLabel: string;
  headline: string;
  leadCopy: string;
  pitchPoints: string[];
  ctaLabel: string;
  ctaBg: string;
  subject: string;
  footerNote: string;
}

function buildScenarioTemplate(
  scenario: DigestScenario,
  firstName: string,
  item: Candidate,
  appUrl: string
): TemplateConfig {
  const award = item.awardAmount || "Tuition & Stipend Support";
  const deadlineStr = formatDeadline(item.deadlineDate);

  switch (scenario) {
    case "recommended":
      return {
        eyebrow: "TAILORED FOR YOUR PROFILE",
        headerBg: "linear-gradient(135deg, #0A4DA2 0%, #1D4ED8 100%)",
        accentColor: "#0A4DA2",
        badgeBg: "#EFF6FF",
        badgeText: "#1D4ED8",
        badgeLabel: "Top Profile Match",
        headline: `${firstName}, this scholarship was practically built for you.`,
        leadCopy: `We ran your academic profile against active Philippine grants, and ${item.title} stood out right at the top. Instead of sending you a long list to sort through, we picked the single strongest shot for you today.`,
        pitchPoints: [
          `Offered by ${item.provider} with ${award}.`,
          `Aligned with your current academic background and eligibility profile.`,
          `Target submission date: ${deadlineStr}.`,
        ],
        ctaLabel: "Check Eligibility & Apply",
        ctaBg: "#0A4DA2",
        subject: `${firstName}, ${item.title} fits your profile`,
        footerNote: `Open iSkolarium anytime at ${appUrl} to save this grant to your personal tracker.`,
      };

    case "popular":
      return {
        eyebrow: "TRENDING ON ISKOLARIUM",
        headerBg: "linear-gradient(135deg, #B45309 0%, #EA580C 100%)",
        accentColor: "#C2410C",
        badgeBg: "#FFF7ED",
        badgeText: "#C2410C",
        badgeLabel: "High Student Demand",
        headline: `Scholars across the country are moving fast on this one.`,
        leadCopy: `${firstName}, ${item.title} is getting serious momentum right now. High-value grants draw strong pools quickly, so getting your documents ready early puts you ahead of the rush.`,
        pitchPoints: [
          `Grant coverage: ${award} from ${item.provider}.`,
          `One of the most saved and tracked scholarships on the platform this week.`,
          `Application window closes: ${deadlineStr}.`,
        ],
        ctaLabel: "View Grant & Get Ahead",
        ctaBg: "#EA580C",
        subject: `Trending now: ${item.title} (${award})`,
        footerNote: `Stay ahead of the crowd by saving your requirements checklist inside iSkolarium.`,
      };

    case "deadline": {
      const daysText =
        item.daysLeft !== null
          ? item.daysLeft === 0
            ? "Closes today"
            : item.daysLeft === 1
            ? "1 day left"
            : `${item.daysLeft} days left`
          : "Closing soon";

      return {
        eyebrow: "DEADLINE ALERT",
        headerBg: "linear-gradient(135deg, #991B1B 0%, #DC2626 100%)",
        accentColor: "#DC2626",
        badgeBg: "#FEF2F2",
        badgeText: "#B91C1C",
        badgeLabel: daysText,
        headline: `Don't let ${item.title} slip past the finish line.`,
        leadCopy: `${firstName}, the application deadline for ${item.title} is right around the corner (${deadlineStr}). Most qualified applicants miss out simply because they wait until the final night.`,
        pitchPoints: [
          `Final deadline: ${deadlineStr} (${daysText}).`,
          `Coverage at stake: ${award} via ${item.provider}.`,
          `Spend 10 minutes today reviewing the required links so you can submit cleanly.`,
        ],
        ctaLabel: "Complete Application Now",
        ctaBg: "#DC2626",
        subject: `Final call (${daysText}): ${item.title}`,
        footerNote: `You are receiving this deadline nudge so you never miss an active opportunity.`,
      };
    }

    case "new":
      return {
        eyebrow: "FRESHLY OPENED GRANT",
        headerBg: "linear-gradient(135deg, #065F46 0%, #059669 100%)",
        accentColor: "#059669",
        badgeBg: "#ECFDF5",
        badgeText: "#047857",
        badgeLabel: "Just Added",
        headline: `Fresh opportunity alert: be among the first to apply.`,
        leadCopy: `${firstName}, ${item.provider} just opened ${item.title} on iSkolarium. Applying early gives you plenty of breathing room to request school documents and stand out before queues build up.`,
        pitchPoints: [
          `Newly published grant offering ${award}.`,
          `Hosted by ${item.provider}.`,
          `Submission deadline: ${deadlineStr}.`,
        ],
        ctaLabel: "Explore New Opportunity",
        ctaBg: "#059669",
        subject: `Just opened: ${item.title} by ${item.provider}`,
        footerNote: `First-mover advantage matters. Bookmark it now so it stays on your radar.`,
      };

    case "sponsored":
      return {
        eyebrow: "OFFICIAL PARTNER SPOTLIGHT",
        headerBg: "linear-gradient(135deg, #0F172A 0%, #1E293B 100%)",
        accentColor: "#0F172A",
        badgeBg: "#FEF3C7",
        badgeText: "#92400E",
        badgeLabel: "Featured Partner",
        headline: item.sponsorTagline?.trim() || `${item.provider} is actively inviting qualified scholars.`,
        leadCopy: `${firstName}, we are spotlighting ${item.title} in partnership with ${item.provider}. They are looking for motivated students ready to take the next step in their academic journey.`,
        pitchPoints: [
          `Official partner program with ${award}.`,
          `Direct verified details straight from ${item.provider}.`,
          `Open for submissions until ${deadlineStr}.`,
        ],
        ctaLabel: "View Official Grant Details",
        ctaBg: "#0F172A",
        subject: `Featured Partner Grant: ${item.title}`,
        footerNote: `Featured Spotlight presented with ${item.provider} on iSkolarium.`,
      };
  }
}

function renderSingleScholarshipEmail(
  scenario: DigestScenario,
  firstName: string,
  item: Candidate,
  appUrl: string
): { subject: string; html: string; text: string } {
  const cfg = buildScenarioTemplate(scenario, firstName, item, appUrl);
  const targetUrl = item.applicationLink || appUrl;
  const award = item.awardAmount || "Tuition & Stipend Support";
  const deadlineStr = formatDeadline(item.deadlineDate);
  const summary = truncateText(item.description || "");

  const bulletsHtml = cfg.pitchPoints
    .map(
      (pt) => `
      <tr>
        <td style="padding:4px 10px 4px 0;vertical-align:top;color:${cfg.accentColor};font-weight:800;font-size:14px;">&bull;</td>
        <td style="padding:4px 0;font-size:13.5px;line-height:1.5;color:#334155;">${escapeHtml(pt)}</td>
      </tr>`
    )
    .join("");

  const html = `
    <div style="background:#F1F5F9;padding:28px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
      <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;">
        <div style="background:${cfg.headerBg};padding:28px 30px;color:#FFFFFF;">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;opacity:0.85;margin-bottom:10px;">
            iSkolarium &middot; ${escapeHtml(cfg.eyebrow)}
          </div>
          <h1 style="font-size:23px;font-weight:800;line-height:1.28;margin:0 0 10px;color:#FFFFFF;">
            ${escapeHtml(cfg.headline)}
          </h1>
          <p style="font-size:14px;line-height:1.55;margin:0;color:rgba(255,255,255,0.92);">
            ${escapeHtml(cfg.leadCopy)}
          </p>
        </div>

        <div style="padding:24px 28px 28px;background:#F8FAFC;">
          <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:22px 22px 24px;">
            <div style="margin-bottom:10px;">
              <span style="font-size:12px;font-weight:700;color:${cfg.accentColor};">
                ${escapeHtml(item.provider)}
              </span>
              <span style="display:inline-block;margin-left:8px;padding:3px 10px;border-radius:999px;background:${cfg.badgeBg};color:${cfg.badgeText};font-size:11px;font-weight:700;">
                ${escapeHtml(cfg.badgeLabel)}
              </span>
            </div>

            <h2 style="font-size:20px;font-weight:800;color:#0F172A;line-height:1.3;margin:0 0 10px;">
              ${escapeHtml(item.title)}
            </h2>

            ${
              summary
                ? `<p style="font-size:13.5px;line-height:1.55;color:#475569;margin:0 0 16px;">${escapeHtml(summary)}</p>`
                : ""
            }

            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:12px 14px;margin-bottom:18px;">
              <table role="presentation" style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="font-size:12px;color:#64748B;padding-bottom:4px;">Grant Coverage</td>
                  <td style="font-size:12px;color:#64748B;padding-bottom:4px;text-align:right;">Application Deadline</td>
                </tr>
                <tr>
                  <td style="font-size:14px;font-weight:700;color:#0F172A;">${escapeHtml(award)}</td>
                  <td style="font-size:14px;font-weight:700;color:#0F172A;text-align:right;">${escapeHtml(deadlineStr)}</td>
                </tr>
              </table>
            </div>

            <table role="presentation" style="width:100%;border-collapse:collapse;margin-bottom:22px;">
              ${bulletsHtml}
            </table>

            <div style="text-align:center;">
              <a href="${escapeHtml(targetUrl)}" style="display:inline-block;background:${cfg.ctaBg};color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:13px 28px;border-radius:999px;">
                ${escapeHtml(cfg.ctaLabel)} &rarr;
              </a>
            </div>
          </div>

          <p style="font-size:11.5px;color:#64748B;text-align:center;margin:18px 0 0;line-height:1.55;">
            ${escapeHtml(cfg.footerNote)}<br/>
            Manage your email preferences anytime inside your <a href="${escapeHtml(appUrl)}/profile" style="color:#0A4DA2;text-decoration:none;font-weight:600;">iSkolarium Profile</a>.
          </p>
        </div>
      </div>
    </div>
  `;

  const text = [
    `iSkolarium | ${cfg.eyebrow}`,
    "",
    cfg.headline,
    cfg.leadCopy,
    "",
    `Scholarship: ${item.title}`,
    `Provider: ${item.provider}`,
    `Coverage: ${award}`,
    `Deadline: ${deadlineStr}`,
    "",
    ...cfg.pitchPoints.map((pt) => `- ${pt}`),
    "",
    `${cfg.ctaLabel}: ${targetUrl}`,
  ].join("\n");

  return { subject: cfg.subject, html, text };
}

export async function buildStudentDigest(
  userId: string,
  forcedScenario?: DigestScenario
): Promise<StudentDigestPayload | null> {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAhead = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [student, activeScholarships] = await Promise.all([
    prisma.userAccount.findUnique({
      where: { id: userId },
      include: {
        studentProfile: true,
        applications: { select: { scholarshipId: true } },
        trackers: { select: { scholarshipId: true } },
      },
    }),
    prisma.scholarship.findMany({
      where: {
        status: "PUBLISHED",
        isArchived: false,
        OR: [{ deadlineDate: null }, { deadlineDate: { gte: startOfToday } }],
      },
      include: {
        criteria: true,
        _count: { select: { trackers: true, applications: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  if (!student || activeScholarships.length === 0) return null;

  const appliedIds = new Set(student.applications.map((a) => a.scholarshipId));
  const trackedIds = new Set(student.trackers.map((t) => t.scholarshipId));

  const studentResidency = [
    student.studentProfile?.city,
    student.studentProfile?.province,
    student.studentProfile?.region,
  ]
    .filter(Boolean)
    .join(", ");

  const studentInput: StudentInput = {
    gwa: student.studentProfile?.gwa ?? 1.75,
    incomeTier: normalizeIncomeTier(student.studentProfile?.incomeBracket),
    residency: studentResidency,
    degreeProgram: student.studentProfile?.program ?? "",
  };

  // Prefer unapplied scholarships; if all are applied, fall back to active pool
  const basePool = activeScholarships.filter((s) => !appliedIds.has(s.id));
  const pool = basePool.length > 0 ? basePool : activeScholarships;

  const candidates: Candidate[] = pool.map((s) => {
    const schInput: ScholarshipInput = {
      title: s.title,
      provider: s.provider,
      requiredGwa: s.criteria?.minGwa ?? null,
      requiredIncome: normalizeRequiredIncome(s.criteria?.maxIncomeBracket),
      requiredResidency: s.criteria?.targetCity || "Any",
      requiredDegree: s.criteria?.targetProgram || "Any",
    };
    const matchScore = calculateMatchScore(studentInput, schInput);
    const engagementScore =
      s._count.applications * 3 + s._count.trackers * 2 + Math.floor(s.viewsCount / 10);

    return {
      id: s.id,
      title: s.title,
      provider: s.provider,
      description: s.description,
      awardAmount: s.awardAmount,
      deadlineDate: s.deadlineDate,
      applicationLink: s.applicationLink,
      createdAt: s.createdAt,
      viewsCount: s.viewsCount,
      isSponsored: s.isSponsored,
      sponsoredUntil: s.sponsoredUntil,
      sponsorTagline: s.sponsorTagline,
      matchScore,
      engagementScore,
      daysLeft: getDaysLeft(s.deadlineDate, now),
      isTracked: trackedIds.has(s.id),
    };
  });

  // Scenario-specific candidate pools
  const sponsoredPool = candidates
    .filter((c) => c.isSponsored && (!c.sponsoredUntil || c.sponsoredUntil >= now))
    .sort((a, b) => b.matchScore - a.matchScore);

  const deadlinePool = candidates
    .filter((c) => c.deadlineDate && c.deadlineDate >= startOfToday && c.deadlineDate <= fourteenDaysAhead)
    .sort((a, b) => {
      if (a.isTracked !== b.isTracked) return a.isTracked ? -1 : 1;
      return (a.daysLeft ?? 999) - (b.daysLeft ?? 999);
    });

  const newPool = candidates
    .filter((c) => c.createdAt >= sevenDaysAgo)
    .sort((a, b) => b.matchScore - a.matchScore || b.createdAt.getTime() - a.createdAt.getTime());

  const recommendedPool = [...candidates].sort(
    (a, b) => b.matchScore - a.matchScore || b.engagementScore - a.engagementScore
  );

  const popularPool = [...candidates].sort(
    (a, b) => b.engagementScore - a.engagementScore || b.viewsCount - a.viewsCount
  );

  let chosenScenario: DigestScenario;
  let chosenItem: Candidate | undefined;
  let usedFallback = false;

  if (forcedScenario) {
    chosenScenario = forcedScenario;
    const map: Record<DigestScenario, Candidate[]> = {
      sponsored: sponsoredPool,
      deadline: deadlinePool,
      new: newPool,
      recommended: recommendedPool,
      popular: popularPool,
    };
    if (map[forcedScenario].length > 0) {
      chosenItem = map[forcedScenario][0];
    } else {
      usedFallback = true;
      chosenItem = recommendedPool[0];
    }
  } else {
    // Smart auto-selection algorithm:
    // 1. Imminent deadline (<= 5 days) takes immediate priority.
    // 2. Otherwise rotate among available high-signal buckets based on day-of-year + user hash.
    const urgentDeadline = deadlinePool.find((c) => (c.daysLeft ?? 99) <= 5);
    if (urgentDeadline) {
      chosenScenario = "deadline";
      chosenItem = urgentDeadline;
    } else {
      const availableBuckets: Array<{ scenario: DigestScenario; item: Candidate }> = [];
      if (sponsoredPool.length > 0) availableBuckets.push({ scenario: "sponsored", item: sponsoredPool[0] });
      if (recommendedPool.length > 0) availableBuckets.push({ scenario: "recommended", item: recommendedPool[0] });
      if (deadlinePool.length > 0) availableBuckets.push({ scenario: "deadline", item: deadlinePool[0] });
      if (newPool.length > 0) availableBuckets.push({ scenario: "new", item: newPool[0] });
      if (popularPool.length > 0) availableBuckets.push({ scenario: "popular", item: popularPool[0] });

      const daySeed = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));
      const userSeed = userId.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const picked = availableBuckets[(daySeed + userSeed) % availableBuckets.length];
      chosenScenario = picked.scenario;
      chosenItem = picked.item;
    }
  }

  if (!chosenItem) return null;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const rawFirst = (student.name || "Scholar").trim().split(/\s+/)[0] || "Scholar";
  const firstName = rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1);

  const rendered = renderSingleScholarshipEmail(chosenScenario, firstName, chosenItem, appUrl);

  return {
    scenario: chosenScenario,
    scholarshipId: chosenItem.id,
    scholarshipTitle: chosenItem.title,
    usedFallback,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
}
