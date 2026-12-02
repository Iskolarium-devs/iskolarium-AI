import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/profile - Fetch student profile
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const profile = await prisma.studentProfile.findUnique({
      where: { userId: user.id },
    });

    return NextResponse.json({ profile, user });
  } catch (error) {
    console.error("Fetch profile error:", error);
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }
}

// PUT /api/profile - Upsert student profile
export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { gwa, age, region, province, university, program, city, incomeBracket } = body;

    const parsedGwa = gwa !== "" && gwa != null ? parseFloat(gwa) : null;
    const parsedAge = age !== "" && age != null && !Number.isNaN(Number(age)) ? parseInt(String(age), 10) : null;

    const profile = await prisma.studentProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        gwa: parsedGwa,
        age: parsedAge,
        region: region ? String(region).trim() : null,
        province: province ? String(province).trim() : null,
        university: university ? university.trim() : null,
        program: program ? program.trim() : null,
        city: city ? city.trim() : null,
        incomeBracket: incomeBracket ? incomeBracket.trim() : null,
      },
      update: {
        gwa: parsedGwa,
        age: parsedAge,
        region: region ? String(region).trim() : null,
        province: province ? String(province).trim() : null,
        university: university ? university.trim() : null,
        program: program ? program.trim() : null,
        city: city ? city.trim() : null,
        incomeBracket: incomeBracket ? incomeBracket.trim() : null,
      },
    });

    return NextResponse.json({ profile });
  } catch (error) {
    console.error("Update profile error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
