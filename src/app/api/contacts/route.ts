import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { contactId } = await req.json();
    if (!contactId || typeof contactId !== "string") {
      return NextResponse.json({ error: "contactId is required" }, { status: 400 });
    }
    if (contactId === user.id) {
      return NextResponse.json({ error: "You cannot add yourself as a contact." }, { status: 400 });
    }

    const target = await prisma.userAccount.findUnique({
      where: { id: contactId },
      select: { id: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    await prisma.userContact.upsert({
      where: { ownerId_contactId: { ownerId: user.id, contactId } },
      create: { ownerId: user.id, contactId },
      update: {},
    });

    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Add contact error:", error);
    return NextResponse.json({ error: "Failed to add contact" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const contactId = searchParams.get("contactId");
    if (!contactId) {
      return NextResponse.json({ error: "contactId is required" }, { status: 400 });
    }

    await prisma.userContact.deleteMany({
      where: { ownerId: user.id, contactId },
    });

    return NextResponse.json({ saved: false });
  } catch (error) {
    console.error("Remove contact error:", error);
    return NextResponse.json({ error: "Failed to remove contact" }, { status: 500 });
  }
}
