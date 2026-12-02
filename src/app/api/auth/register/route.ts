import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, signToken, TOKEN_COOKIE_NAME } from "@/lib/auth";
import { sendTransactionalEmail } from "@/lib/email";

function isAllowedEmailDomain(email: string): boolean {
  const parts = email.split("@");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const domain = parts[1].toLowerCase();
  return (
    domain === "gmail.com" ||
    domain === "googlemail.com" ||
    domain.endsWith(".edu.ph")
  );
}

export async function POST(req: Request) {
  try {
    const { name, username, email, password } = await req.json();

    if (!name || !username || !email || !password) {
      return NextResponse.json(
        { error: "Name, username, email, and password are required" },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const normalizedUsername = String(username).trim().replace(/^@/, "").toLowerCase();

    if (!isAllowedEmailDomain(normalizedEmail)) {
      return NextResponse.json(
        { error: "Please register with a valid @gmail.com or .edu.ph email address." },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9_]{3,24}$/.test(normalizedUsername)) {
      return NextResponse.json(
        { error: "Username must be 3-24 characters using only lowercase letters, numbers, or underscores." },
        { status: 400 }
      );
    }

    const existingUsername = await prisma.userAccount.findUnique({
      where: { username: normalizedUsername },
    });
    if (existingUsername) {
      return NextResponse.json(
        { error: "That @username is already taken. Try another one." },
        { status: 409 }
      );
    }

    const existingUser = await prisma.userAccount.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return NextResponse.json({ error: "Email is already registered" }, { status: 409 });
    }

    const userRole = "STUDENT";
    const passwordHash = await hashPassword(password);
    const verifyCode = String(Math.floor(100000 + Math.random() * 900000));
    const verifyExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const newUser = await prisma.userAccount.create({
      data: {
        name: String(name).trim(),
        email: normalizedEmail,
        username: normalizedUsername,
        passwordHash,
        role: userRole,
        status: "ACTIVE",
        emailVerified: false,
        emailVerifyCode: verifyCode,
        emailVerifyExpiresAt: verifyExpiresAt,
      },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        role: true,
        status: true,
        emailVerified: true,
        hasSelectedRole: true,
      },
    });

    const token = signToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role,
      hasSelectedRole: false,
      emailVerified: false,
    });

    const safeName = newUser.name.replace(/[<>&"]/g, "");
    await sendTransactionalEmail({
      to: newUser.email,
      subject: "Verify your iSkolarium Gmail address",
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#F8FAFC;border-radius:16px;"><h2 style="color:#0A4DA2;margin:0 0 8px;">Verify your Gmail</h2><p style="font-size:14px;color:#334155;">Hi ${safeName}, enter this 6-digit code in iSkolarium to verify your account:</p><div style="font-size:32px;font-weight:800;letter-spacing:6px;color:#0F172A;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:12px;padding:14px;text-align:center;margin:16px 0;">${verifyCode}</div><p style="font-size:12px;color:#64748B;">This code expires in 15 minutes.</p></div>`,
      text: `Hi ${newUser.name}, your iSkolarium verification code is: ${verifyCode} (expires in 15 minutes).`,
    });

    const response = NextResponse.json(
      { user: newUser, requiresVerification: true },
      { status: 201 }
    );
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
    console.error("Registration error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
