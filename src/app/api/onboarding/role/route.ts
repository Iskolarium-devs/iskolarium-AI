import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, signToken, TOKEN_COOKIE_NAME } from "@/lib/auth";

const ALLOWED_ORG_TYPES = new Set([
  "School",
  "Government",
  "NGO",
  "Corporate",
  "Other",
]);

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    // Admins are provisioned via seed/database only — never alter via public onboarding.
    if (currentUser.role === "ADMIN") {
      return NextResponse.json(
        { error: "Administrator accounts cannot be modified through onboarding." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const selectedRole = typeof body?.role === "string" ? body.role.trim().toUpperCase() : "";

    // NEVER expose ADMIN through public onboarding
    if (selectedRole !== "STUDENT" && selectedRole !== "PROVIDER") {
      return NextResponse.json(
        { error: "Invalid role selection. Choose STUDENT or PROVIDER." },
        { status: 400 }
      );
    }

    let updateData: {
      role: string;
      hasSelectedRole: boolean;
      organizationName?: string | null;
      organizationType?: string | null;
      officialWebsiteUrl?: string | null;
      verificationProofUrl?: string | null;
      verificationStatus: string;
    };

    if (selectedRole === "PROVIDER") {
      const organizationName =
        typeof body?.organizationName === "string" ? body.organizationName.trim() : "";
      const organizationType =
        typeof body?.organizationType === "string" ? body.organizationType.trim() : "";
      const officialWebsiteUrl =
        typeof body?.officialWebsiteUrl === "string" ? body.officialWebsiteUrl.trim() : "";
      const verificationProofUrl =
        typeof body?.verificationProofUrl === "string" ? body.verificationProofUrl.trim() : "";

      if (organizationName.length < 2 || organizationName.length > 120) {
        return NextResponse.json(
          { error: "Organization name must be between 2 and 120 characters." },
          { status: 400 }
        );
      }

      if (!ALLOWED_ORG_TYPES.has(organizationType)) {
        return NextResponse.json(
          { error: "Please select a valid organization type." },
          { status: 400 }
        );
      }

      if (!officialWebsiteUrl || !isValidHttpUrl(officialWebsiteUrl)) {
        return NextResponse.json(
          { error: "Please enter a valid official website URL starting with https:// or http://." },
          { status: 400 }
        );
      }

      if (verificationProofUrl && !isValidHttpUrl(verificationProofUrl)) {
        return NextResponse.json(
          { error: "Verification proof URL must be a valid https:// or http:// link." },
          { status: 400 }
        );
      }

      updateData = {
        role: "PROVIDER",
        hasSelectedRole: true,
        organizationName,
        organizationType,
        officialWebsiteUrl,
        verificationProofUrl: verificationProofUrl || null,
        verificationStatus:
          currentUser.verificationStatus === "VERIFIED" ? "VERIFIED" : "PENDING",
      };
    } else {
      updateData = {
        role: "STUDENT",
        hasSelectedRole: true,
        verificationStatus: "NONE",
      };
    }

    // Optional Step 2 Academic Profile save for Scholars (unless skipped)
    if (selectedRole === "STUDENT" && !body?.skipProfile && body?.studentProfile) {
      const sp = body.studentProfile;
      const parsedAge =
        sp.age !== "" && sp.age != null && !Number.isNaN(Number(sp.age))
          ? parseInt(String(sp.age), 10)
          : null;
      const region = typeof sp.region === "string" && sp.region.trim() ? sp.region.trim() : null;
      const province = typeof sp.province === "string" && sp.province.trim() ? sp.province.trim() : null;
      const parsedGwa =
        sp.gwa !== "" && sp.gwa != null && !Number.isNaN(Number(sp.gwa))
          ? parseFloat(String(sp.gwa))
          : null;
      const university = typeof sp.university === "string" && sp.university.trim() ? sp.university.trim() : null;
      const program = typeof sp.program === "string" && sp.program.trim() ? sp.program.trim() : null;
      const city = typeof sp.city === "string" && sp.city.trim() ? sp.city.trim() : null;
      const incomeBracket =
        typeof sp.incomeBracket === "string" && ["LOW", "MIDDLE", "HIGH"].includes(sp.incomeBracket.toUpperCase())
          ? sp.incomeBracket.toUpperCase()
          : null;

      if (parsedGwa !== null || parsedAge !== null || region || province || university || program || city || incomeBracket) {
        await prisma.studentProfile.upsert({
          where: { userId: currentUser.id },
          create: { userId: currentUser.id, gwa: parsedGwa, age: parsedAge, region, province, university, program, city, incomeBracket },
          update: { gwa: parsedGwa, age: parsedAge, region, province, university, program, city, incomeBracket },
        });
      }
    }

    const updatedUser = await prisma.userAccount.update({
      where: { id: currentUser.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        hasSelectedRole: true,
        emailVerified: true,
        organizationName: true,
        organizationType: true,
        officialWebsiteUrl: true,
        verificationProofUrl: true,
        verificationStatus: true,
      },
    });

    // Re-sign JWT cookie so middleware immediately sees the updated role & onboarding completion
    const token = signToken({
      userId: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
      hasSelectedRole: true,
      emailVerified: updatedUser.role === "ADMIN" ? true : updatedUser.emailVerified,
    });

    const redirectTo = updatedUser.role === "PROVIDER" ? "/provider" : "/";
    const response = NextResponse.json({
      user: updatedUser,
      redirectTo,
    });

    response.cookies.set({
      name: TOKEN_COOKIE_NAME,
      value: token,
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Onboarding role selection error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
