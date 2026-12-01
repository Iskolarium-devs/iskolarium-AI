import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { parseJsonStringArray, type DocumentLinkItem } from "@/lib/gatekeeper";

type Params = { params: Promise<{ id: string }> };

function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '""';
  let str = String(raw).replace(/\r\n/g, " ").replace(/[\r\n]/g, " ");
  // Prevent CSV formula injection when opened in Excel/Sheets
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function toAbsoluteUrl(rawUrl: string, origin: string): string {
  if (rawUrl.startsWith("/")) {
    return `${origin}${rawUrl}`;
  }
  return rawUrl;
}

function formatDocumentLinks(raw: unknown, origin: string): string {
  if (!Array.isArray(raw)) return "";
  return (raw as DocumentLinkItem[])
    .filter((d) => d && typeof d.url === "string")
    .map((d) => `${d.label || "Document"}: ${toAbsoluteUrl(d.url, origin)}`)
    .join(" | ");
}

// GET /api/provider/scholarships/[id]/applications/export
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
      select: { id: true, title: true, providerUserId: true },
    });

    if (!scholarship) {
      return NextResponse.json({ error: "Scholarship not found." }, { status: 404 });
    }

    if (scholarship.providerUserId !== sessionUser.id) {
      return NextResponse.json(
        { error: "You do not have permission to export applications for this scholarship." },
        { status: 403 }
      );
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
      new URL(req.url).origin;

    const applications = await prisma.application.findMany({
      where: { scholarshipId: id },
      include: {
        student: {
          select: {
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
      orderBy: [
        { passedHardGates: "desc" },
        { matchScoreSnapshot: "desc" },
        { createdAt: "asc" },
      ],
    });

    const headers = [
      "Rank",
      "Eligible",
      "Gate Notes",
      "Student Name",
      "Email",
      "School",
      "Major",
      "GWA",
      "Income Tier",
      "Residency",
      "Match %",
      "Status",
      "Combined PDF Packet",
      "Documents",
      "Feedback Sent",
      "Internal Notes",
    ];

    const lines: string[] = [headers.map(escapeCsvCell).join(",")];

    applications.forEach((app, index) => {
      const profile = app.student.studentProfile;
      const gateNotes = parseJsonStringArray(app.gateFailureReasons).join("; ");
      const docLinks = formatDocumentLinks(app.documentLinksJson, origin);
      const packetUrl = `${origin}/api/provider/applications/${app.id}/packet`;

      const row = [
        index + 1,
        app.passedHardGates ? "Yes" : "No",
        gateNotes || "Passed all gates",
        app.student.name,
        app.student.email,
        profile?.university || "",
        profile?.program || "",
        profile?.gwa != null ? profile.gwa.toFixed(2) : "",
        profile?.incomeBracket || "",
        profile?.city || "",
        `${app.matchScoreSnapshot}%`,
        app.status,
        packetUrl,
        docLinks,
        app.feedbackComment || "",
        app.internalNotes || "",
      ];

      lines.push(row.map(escapeCsvCell).join(","));
    });

    const safeSlug = scholarship.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);
    const filename = `shortlist-${safeSlug || scholarship.id}.csv`;

    return new Response(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export shortlist CSV error:", error);
    return NextResponse.json(
      { error: "Failed to export shortlist CSV." },
      { status: 500 }
    );
  }
}
