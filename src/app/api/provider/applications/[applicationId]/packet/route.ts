import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  parseJsonStringArray,
  type DocumentLinkItem,
  type QuestionAnswerItem,
} from "@/lib/gatekeeper";
import {
  parseInternalFileUrl,
  readApplicationFileBySegments,
} from "@/lib/file-storage";

export const runtime = "nodejs";

type Params = { params: Promise<{ applicationId: string }> };

// A4 dimensions in points (72 pt/in)
const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN = 44;
const CONTENT_WIDTH = A4_WIDTH - MARGIN * 2;

const COLOR_NAVY = rgb(10 / 255, 77 / 255, 162 / 255);
const COLOR_DARK = rgb(15 / 255, 23 / 255, 42 / 255);
const COLOR_MUTED = rgb(71 / 255, 85 / 255, 105 / 255);
const COLOR_BORDER = rgb(226 / 255, 232 / 255, 240 / 255);
const COLOR_BG = rgb(248 / 255, 250 / 255, 252 / 255);
const COLOR_GREEN = rgb(21 / 255, 128 / 255, 61 / 255);
const COLOR_RED = rgb(185 / 255, 28 / 255, 28 / 255);

/**
 * Standard Helvetica/WinAnsi in pdf-lib only supports single-byte Latin characters.
 * Normalize peso signs, smart quotes, dashes, and strip unsupported glyphs so PDF generation never throws.
 */
function toWinAnsiSafe(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/₱/g, "PHP ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/•/g, "-")
    .replace(/\u00a0/g, " ")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?");
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = toWinAnsiSafe(text);
  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }

    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Break overly long unbroken tokens (like URLs)
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxWidth) {
              if (chunk) lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

function parseDocuments(raw: unknown): DocumentLinkItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is DocumentLinkItem =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as DocumentLinkItem).label === "string" &&
      typeof (item as DocumentLinkItem).url === "string"
  );
}

function parseAnswers(raw: unknown): QuestionAnswerItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is QuestionAnswerItem =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as QuestionAnswerItem).question === "string" &&
      typeof (item as QuestionAnswerItem).answer === "string"
  );
}

// GET /api/provider/applications/[applicationId]/packet — Combined A4 PDF Dossier
export async function GET(req: Request, { params }: Params) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { applicationId } = await params;
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        scholarship: {
          select: {
            id: true,
            title: true,
            provider: true,
            providerUserId: true,
            awardAmount: true,
          },
        },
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

    if (!application) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    const isOwnerProvider =
      user.role === "PROVIDER" &&
      application.scholarship.providerUserId === user.id;
    const isAdmin = user.role === "ADMIN";
    const isApplicant = application.studentId === user.id;

    if (!isOwnerProvider && !isAdmin && !isApplicant) {
      return NextResponse.json(
        { error: "You do not have permission to download this application packet." },
        { status: 403 }
      );
    }

    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle(
      toWinAnsiSafe(`${application.student.name} - ${application.scholarship.title} Packet`)
    );
    pdfDoc.setCreator("Iskolarium Gatekeeper ATS");

    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let page: PDFPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
    let cursorY = A4_HEIGHT - MARGIN;

    const ensureSpace = (neededHeight: number) => {
      if (cursorY - neededHeight < MARGIN + 24) {
        page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
        cursorY = A4_HEIGHT - MARGIN;
      }
    };

    const drawSectionHeading = (title: string) => {
      ensureSpace(34);
      cursorY -= 8;
      page.drawText(toWinAnsiSafe(title.toUpperCase()), {
        x: MARGIN,
        y: cursorY,
        size: 9.5,
        font: fontBold,
        color: COLOR_NAVY,
      });
      cursorY -= 6;
      page.drawLine({
        start: { x: MARGIN, y: cursorY },
        end: { x: A4_WIDTH - MARGIN, y: cursorY },
        thickness: 0.75,
        color: COLOR_BORDER,
      });
      cursorY -= 14;
    };

    // ── Header Banner ──
    page.drawRectangle({
      x: MARGIN,
      y: cursorY - 62,
      width: CONTENT_WIDTH,
      height: 62,
      color: COLOR_BG,
      borderColor: COLOR_BORDER,
      borderWidth: 1,
    });

    page.drawText("ISKOLARIUM SCHOLARSHIP APPLICATION DOSSIER", {
      x: MARGIN + 14,
      y: cursorY - 18,
      size: 8.5,
      font: fontBold,
      color: COLOR_NAVY,
    });

    const titleLines = wrapText(
      application.scholarship.title,
      fontBold,
      14,
      CONTENT_WIDTH - 28
    );
    page.drawText(titleLines[0] || "Scholarship Application", {
      x: MARGIN + 14,
      y: cursorY - 37,
      size: 14,
      font: fontBold,
      color: COLOR_DARK,
    });

    page.drawText(
      toWinAnsiSafe(
        `Provider: ${application.scholarship.provider}   |   Submitted: ${new Date(
          application.createdAt
        ).toLocaleDateString("en-PH", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })}   |   Status: ${application.status}`
      ),
      {
        x: MARGIN + 14,
        y: cursorY - 53,
        size: 8.5,
        font: fontRegular,
        color: COLOR_MUTED,
      }
    );

    cursorY -= 80;

    // ── Applicant Profile & Gatekeeper Summary ──
    drawSectionHeading("Applicant Profile & Gatekeeper Evaluation");

    const profile = application.student.studentProfile;
    const gateReasons = parseJsonStringArray(application.gateFailureReasons);
    const metaRows: [string, string][] = [
      ["Applicant Name", application.student.name],
      ["Email Address", application.student.email],
      [
        "University / School",
        profile?.university || "Not provided",
      ],
      [
        "Degree Program / Major",
        profile?.program || "Not provided",
      ],
      [
        "GWA",
        profile?.gwa != null ? profile.gwa.toFixed(2) : "Not provided",
      ],
      [
        "Household Income Tier",
        profile?.incomeBracket || "Not provided",
      ],
      [
        "City / Residency",
        profile?.city || "Not provided",
      ],
      [
        "Match Score Snapshot",
        `${application.matchScoreSnapshot}% (${
          application.passedHardGates
            ? "Passed All Hard Gates"
            : "Flagged by Hard Gates"
        })`,
      ],
    ];

    for (const [label, value] of metaRows) {
      ensureSpace(18);
      page.drawText(toWinAnsiSafe(`${label}:`), {
        x: MARGIN,
        y: cursorY,
        size: 9.5,
        font: fontBold,
        color: COLOR_MUTED,
      });
      const valColor =
        label === "Match Score Snapshot"
          ? application.passedHardGates
            ? COLOR_GREEN
            : COLOR_RED
          : COLOR_DARK;
      const valLines = wrapText(value, fontRegular, 9.5, CONTENT_WIDTH - 145);
      valLines.forEach((line, idx) => {
        if (idx > 0) {
          cursorY -= 13;
          ensureSpace(15);
        }
        page.drawText(line, {
          x: MARGIN + 145,
          y: cursorY,
          size: 9.5,
          font: idx === 0 && label === "Applicant Name" ? fontBold : fontRegular,
          color: valColor,
        });
      });
      cursorY -= 16;
    }

    if (!application.passedHardGates && gateReasons.length > 0) {
      ensureSpace(24);
      page.drawText("Hard Gate Flags:", {
        x: MARGIN,
        y: cursorY,
        size: 9.5,
        font: fontBold,
        color: COLOR_RED,
      });
      cursorY -= 14;
      for (const reason of gateReasons) {
        const lines = wrapText(`- ${reason}`, fontRegular, 9, CONTENT_WIDTH - 12);
        for (const line of lines) {
          ensureSpace(14);
          page.drawText(line, {
            x: MARGIN + 10,
            y: cursorY,
            size: 9,
            font: fontRegular,
            color: COLOR_RED,
          });
          cursorY -= 13;
        }
      }
      cursorY -= 6;
    }

    // ── Screening Questions & Answers ──
    const answers = parseAnswers(application.answersJson);
    if (answers.length > 0) {
      drawSectionHeading("Screening Questions & Responses");
      for (let i = 0; i < answers.length; i++) {
        const qa = answers[i];
        const qLines = wrapText(
          `${i + 1}. ${qa.question}`,
          fontBold,
          9.5,
          CONTENT_WIDTH
        );
        const aLines = wrapText(qa.answer, fontRegular, 9.5, CONTENT_WIDTH - 12);

        ensureSpace((qLines.length + aLines.length) * 14 + 14);
        for (const line of qLines) {
          page.drawText(line, {
            x: MARGIN,
            y: cursorY,
            size: 9.5,
            font: fontBold,
            color: COLOR_DARK,
          });
          cursorY -= 13;
        }
        for (const line of aLines) {
          ensureSpace(15);
          page.drawText(line, {
            x: MARGIN + 10,
            y: cursorY,
            size: 9.5,
            font: fontRegular,
            color: COLOR_MUTED,
          });
          cursorY -= 13;
        }
        cursorY -= 8;
      }
    }

    // ── Attached Requirements Index ──
    const docs = parseDocuments(application.documentLinksJson);
    drawSectionHeading(`Submitted Requirements (${docs.length})`);

    if (docs.length === 0) {
      ensureSpace(18);
      page.drawText("No documents were attached to this application.", {
        x: MARGIN,
        y: cursorY,
        size: 9.5,
        font: fontRegular,
        color: COLOR_MUTED,
      });
      cursorY -= 16;
    } else {
      docs.forEach((doc, idx) => {
        const isInternal = Boolean(parseInternalFileUrl(doc.url));
        const desc = isInternal
          ? `${idx + 1}. ${doc.label} — Attached in packet (${doc.fileName || "Uploaded file"})`
          : `${idx + 1}. ${doc.label} — External link: ${doc.url}`;
        const lines = wrapText(desc, fontRegular, 9, CONTENT_WIDTH);
        for (const line of lines) {
          ensureSpace(14);
          page.drawText(line, {
            x: MARGIN,
            y: cursorY,
            size: 9,
            font: fontRegular,
            color: isInternal ? COLOR_DARK : COLOR_NAVY,
          });
          cursorY -= 13;
        }
        cursorY -= 3;
      });
    }

    // ── Append Uploaded PDFs and Images ──
    for (const doc of docs) {
      const parsed = parseInternalFileUrl(doc.url);
      if (!parsed) continue;

      const fileData = await readApplicationFileBySegments(
        parsed.studentId,
        parsed.filename
      );

      if (!fileData) {
        const notePage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
        notePage.drawText(toWinAnsiSafe(`Attachment Missing: ${doc.label}`), {
          x: MARGIN,
          y: A4_HEIGHT - MARGIN - 20,
          size: 13,
          font: fontBold,
          color: COLOR_RED,
        });
        notePage.drawText(
          toWinAnsiSafe(`Expected file (${doc.fileName || parsed.filename}) was not found in storage.`),
          {
            x: MARGIN,
            y: A4_HEIGHT - MARGIN - 42,
            size: 10,
            font: fontRegular,
            color: COLOR_MUTED,
          }
        );
        continue;
      }

      if (fileData.mimeType === "application/pdf") {
        try {
          const attachedPdf = await PDFDocument.load(fileData.buffer, {
            ignoreEncryption: true,
          });
          const copiedPages = await pdfDoc.copyPages(
            attachedPdf,
            attachedPdf.getPageIndices()
          );
          for (const copied of copiedPages) {
            pdfDoc.addPage(copied);
          }
        } catch {
          const errPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
          errPage.drawText(toWinAnsiSafe(`Attachment Could Not Be Merged: ${doc.label}`), {
            x: MARGIN,
            y: A4_HEIGHT - MARGIN - 20,
            size: 13,
            font: fontBold,
            color: COLOR_RED,
          });
          errPage.drawText(
            "This PDF is password-protected or uses an unsupported format. Open it directly in the Provider Drawer.",
            {
              x: MARGIN,
              y: A4_HEIGHT - MARGIN - 42,
              size: 10,
              font: fontRegular,
              color: COLOR_MUTED,
            }
          );
        }
      } else if (
        fileData.mimeType === "image/jpeg" ||
        fileData.mimeType === "image/png"
      ) {
        try {
          const embeddedImg =
            fileData.mimeType === "image/jpeg"
              ? await pdfDoc.embedJpg(fileData.buffer)
              : await pdfDoc.embedPng(fileData.buffer);

          const imgPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);

          // Document caption header
          imgPage.drawText(toWinAnsiSafe(doc.label), {
            x: MARGIN,
            y: A4_HEIGHT - MARGIN - 8,
            size: 11,
            font: fontBold,
            color: COLOR_DARK,
          });
          imgPage.drawText(
            toWinAnsiSafe(doc.fileName || parsed.filename),
            {
              x: MARGIN,
              y: A4_HEIGHT - MARGIN - 22,
              size: 8.5,
              font: fontRegular,
              color: COLOR_MUTED,
            }
          );
          imgPage.drawLine({
            start: { x: MARGIN, y: A4_HEIGHT - MARGIN - 30 },
            end: { x: A4_WIDTH - MARGIN, y: A4_HEIGHT - MARGIN - 30 },
            thickness: 0.75,
            color: COLOR_BORDER,
          });

          const maxImgWidth = CONTENT_WIDTH;
          const maxImgHeight = A4_HEIGHT - MARGIN * 2 - 48;
          const scale = Math.min(
            maxImgWidth / embeddedImg.width,
            maxImgHeight / embeddedImg.height,
            1
          );
          const drawWidth = embeddedImg.width * scale;
          const drawHeight = embeddedImg.height * scale;
          const drawX = MARGIN + (maxImgWidth - drawWidth) / 2;
          const drawY =
            A4_HEIGHT - MARGIN - 42 - drawHeight;

          imgPage.drawImage(embeddedImg, {
            x: drawX,
            y: drawY,
            width: drawWidth,
            height: drawHeight,
          });
        } catch {
          const errPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
          errPage.drawText(toWinAnsiSafe(`Image Could Not Be Embedded: ${doc.label}`), {
            x: MARGIN,
            y: A4_HEIGHT - MARGIN - 20,
            size: 13,
            font: fontBold,
            color: COLOR_RED,
          });
        }
      }
    }

    const pdfBytes = await pdfDoc.save();
    const safeName = application.student.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    const filename = `packet-${safeName || application.id}.pdf`;
    const { searchParams } = new URL(req.url);
    const inline = searchParams.get("inline") === "1";

    return new NextResponse(new Uint8Array(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Generate application PDF packet error:", error);
    return NextResponse.json(
      { error: "Failed to generate combined PDF packet." },
      { status: 500 }
    );
  }
}
