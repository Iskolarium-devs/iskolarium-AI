import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";

export const APPLICATION_STORAGE_ROOT = path.join(
  process.cwd(),
  "storage",
  "applications"
);

export const MAX_APPLICATION_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedApplicationMime =
  | "application/pdf"
  | "image/jpeg"
  | "image/png";

const MIME_TO_EXT: Record<AllowedApplicationMime, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const EXT_TO_MIME: Record<string, AllowedApplicationMime> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export function isSafePathSegment(segment: string): boolean {
  return (
    segment.length > 0 &&
    segment.length <= 160 &&
    /^[a-zA-Z0-9._-]+$/.test(segment) &&
    !segment.includes("..")
  );
}

/**
 * Inspects file magic bytes to verify genuine PDF, JPEG, or PNG payloads
 * regardless of the client-supplied Content-Type or file extension.
 */
export function detectMimeFromMagicBytes(
  buffer: Buffer
): AllowedApplicationMime | null {
  if (buffer.length < 8) return null;

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return "application/pdf";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  return null;
}

export function sanitizeDisplayFileName(raw: string, fallbackExt: string): string {
  const base = path.basename(raw || "").replace(/[^\w.\- ()]/g, "_").trim();
  if (!base) return `document.${fallbackExt}`;
  return base.slice(0, 120);
}

export function buildApplicationFileUrl(studentId: string, filename: string): string {
  return `/api/files/applications/${encodeURIComponent(studentId)}/${encodeURIComponent(filename)}`;
}

export function parseInternalFileUrl(
  url: string
): { studentId: string; filename: string; storageKey: string } | null {
  const trimmed = url.trim();
  const match = trimmed.match(
    /^\/api\/files\/applications\/([^/?#]+)\/([^/?#]+)$/
  );
  if (!match) return null;

  const studentId = decodeURIComponent(match[1]);
  const filename = decodeURIComponent(match[2]);
  if (!isSafePathSegment(studentId) || !isSafePathSegment(filename)) {
    return null;
  }

  return {
    studentId,
    filename,
    storageKey: `${studentId}/${filename}`,
  };
}

export function resolveApplicationFilePath(
  studentId: string,
  filename: string
): string | null {
  if (!isSafePathSegment(studentId) || !isSafePathSegment(filename)) {
    return null;
  }
  const resolvedRoot = path.resolve(APPLICATION_STORAGE_ROOT);
  const resolvedTarget = path.resolve(resolvedRoot, studentId, filename);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

export async function saveApplicationFile(params: {
  studentId: string;
  originalName: string;
  buffer: Buffer;
  mimeType: AllowedApplicationMime;
}) {
  const { studentId, originalName, buffer, mimeType } = params;
  if (!isSafePathSegment(studentId)) {
    throw new Error("Invalid student identifier for storage.");
  }

  const ext = MIME_TO_EXT[mimeType];
  const filename = `${randomUUID()}.${ext}`;
  const studentDir = path.resolve(APPLICATION_STORAGE_ROOT, studentId);
  await fs.mkdir(studentDir, { recursive: true });

  const fullPath = resolveApplicationFilePath(studentId, filename);
  if (!fullPath) {
    throw new Error("Unsafe storage target path.");
  }

  await fs.writeFile(fullPath, buffer);

  return {
    storageKey: `${studentId}/${filename}`,
    url: buildApplicationFileUrl(studentId, filename),
    fileName: sanitizeDisplayFileName(originalName, ext),
    mimeType,
    sizeBytes: buffer.length,
    source: "UPLOAD" as const,
  };
}

export async function applicationFileExists(
  studentId: string,
  filename: string
): Promise<boolean> {
  const fullPath = resolveApplicationFilePath(studentId, filename);
  if (!fullPath) return false;
  try {
    const stat = await fs.stat(fullPath);
    return stat.isFile();
  } catch {
    return false;
  }
}

export async function readApplicationFileBySegments(
  studentId: string,
  filename: string
): Promise<{ buffer: Buffer; mimeType: AllowedApplicationMime } | null> {
  const fullPath = resolveApplicationFilePath(studentId, filename);
  if (!fullPath) return null;

  try {
    const buffer = await fs.readFile(fullPath);
    const detected =
      detectMimeFromMagicBytes(buffer) ??
      EXT_TO_MIME[path.extname(filename).toLowerCase()];
    if (!detected) return null;
    return { buffer, mimeType: detected };
  } catch {
    return null;
  }
}
