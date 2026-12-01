import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  detectMimeFromMagicBytes,
  MAX_APPLICATION_FILE_BYTES,
  saveApplicationFile,
} from "@/lib/file-storage";

export const runtime = "nodejs";

// POST /api/uploads/application-doc — Direct PDF / JPG / PNG upload for student applications
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please log in to upload files." }, { status: 401 });
    }
    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Only student accounts can upload application requirements." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const rawFile = formData.get("file");

    if (!rawFile || !(rawFile instanceof File)) {
      return NextResponse.json(
        { error: "No file provided. Please select a PDF, JPG, or PNG file." },
        { status: 400 }
      );
    }

    if (rawFile.size <= 0) {
      return NextResponse.json(
        { error: "The selected file is empty." },
        { status: 400 }
      );
    }

    if (rawFile.size > MAX_APPLICATION_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 5 MB limit. Please compress or resize it first." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await rawFile.arrayBuffer());
    const detectedMime = detectMimeFromMagicBytes(buffer);

    if (!detectedMime) {
      return NextResponse.json(
        {
          error:
            "Unsupported file format. Only valid PDF, JPG, and PNG files are accepted.",
        },
        { status: 400 }
      );
    }

    const saved = await saveApplicationFile({
      studentId: user.id,
      originalName: rawFile.name,
      buffer,
      mimeType: detectedMime,
    });

    return NextResponse.json({ file: saved }, { status: 201 });
  } catch (error) {
    console.error("Application file upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload document. Please try again." },
      { status: 500 }
    );
  }
}
