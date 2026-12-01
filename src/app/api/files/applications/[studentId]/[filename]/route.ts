import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  buildApplicationFileUrl,
  isSafePathSegment,
  readApplicationFileBySegments,
} from "@/lib/file-storage";
import type { DocumentLinkItem } from "@/lib/gatekeeper";

export const runtime = "nodejs";

type Params = {
  params: Promise<{ studentId: string; filename: string }>;
};

function hasReferencedFile(
  rawDocs: unknown,
  storageKey: string,
  expectedUrl: string
): boolean {
  if (!Array.isArray(rawDocs)) return false;
  return (rawDocs as DocumentLinkItem[]).some((doc) => {
    if (!doc || typeof doc !== "object") return false;
    return doc.storageKey === storageKey || doc.url === expectedUrl;
  });
}

// GET /api/files/applications/[studentId]/[filename] — Guarded inline viewer / download
export async function GET(req: Request, { params }: Params) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { studentId, filename } = await params;
    if (!isSafePathSegment(studentId) || !isSafePathSegment(filename)) {
      return NextResponse.json({ error: "Invalid file path." }, { status: 400 });
    }

    const storageKey = `${studentId}/${filename}`;
    const expectedUrl = buildApplicationFileUrl(studentId, filename);

    let authorized = false;

    if (user.role === "ADMIN" || user.id === studentId) {
      authorized = true;
    } else if (user.role === "PROVIDER") {
      const providerApps = await prisma.application.findMany({
        where: {
          studentId,
          scholarship: {
            providerUserId: user.id,
          },
        },
        select: {
          documentLinksJson: true,
        },
      });

      authorized = providerApps.some((app) =>
        hasReferencedFile(app.documentLinksJson, storageKey, expectedUrl)
      );
    }

    if (!authorized) {
      return NextResponse.json(
        { error: "You do not have permission to view this document." },
        { status: 403 }
      );
    }

    const fileData = await readApplicationFileBySegments(studentId, filename);
    if (!fileData) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const forceDownload = searchParams.get("download") === "1";
    const disposition = forceDownload ? "attachment" : "inline";

    return new NextResponse(new Uint8Array(fileData.buffer), {
      status: 200,
      headers: {
        "Content-Type": fileData.mimeType,
        "Content-Disposition": `${disposition}; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    console.error("Serve application file error:", error);
    return NextResponse.json(
      { error: "Failed to load document." },
      { status: 500 }
    );
  }
}
