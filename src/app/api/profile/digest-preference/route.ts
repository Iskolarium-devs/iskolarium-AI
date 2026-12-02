import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const emailDigestEnabled = Boolean(body?.emailDigestEnabled);

    await prisma.userAccount.update({
      where: { id: user.id },
      data: { emailDigestEnabled },
    });

    return NextResponse.json({ ok: true, emailDigestEnabled });
  } catch (error) {
    console.error("Digest preference error:", error);
    return NextResponse.json({ error: "Failed to update digest preference." }, { status: 500 });
  }
}
