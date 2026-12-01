export interface UploadedDocMeta {
  url: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  source: "UPLOAD";
}

export const CLIENT_MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Converts WebP images to JPEG client-side so pdf-lib can embed them natively.
 */
async function normalizeFileForUpload(file: File): Promise<File> {
  const isWebp =
    file.type === "image/webp" || file.name.toLowerCase().endsWith(".webp");
  if (!isWebp) return file;

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Unable to convert WebP image in this browser.");
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.9)
  );
  if (!blob) {
    throw new Error("Failed to convert WebP image to JPEG.");
  }

  const jpgName = file.name.replace(/\.webp$/i, "") + ".jpg";
  return new File([blob], jpgName, { type: "image/jpeg" });
}

export async function uploadApplicationDocument(
  rawFile: File
): Promise<UploadedDocMeta> {
  const allowedExtensions = /\.(pdf|jpe?g|png|webp)$/i;
  const allowedMimes = new Set([
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
  ]);

  if (!allowedMimes.has(rawFile.type) && !allowedExtensions.test(rawFile.name)) {
    throw new Error("Only PDF, JPG, PNG, and WebP files are supported.");
  }

  const fileToSend = await normalizeFileForUpload(rawFile);

  if (fileToSend.size > CLIENT_MAX_FILE_BYTES) {
    throw new Error("File exceeds the 5 MB limit. Please compress it first.");
  }

  const formData = new FormData();
  formData.append("file", fileToSend);

  const res = await fetch("/api/uploads/application-doc", {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok || !data?.file) {
    throw new Error(data?.error || "Failed to upload file.");
  }

  return data.file as UploadedDocMeta;
}
