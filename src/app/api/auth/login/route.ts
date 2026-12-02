import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { comparePassword, signToken, TOKEN_COOKIE_NAME } from "@/lib/auth";
import { sendTransactionalEmail } from "@/lib/email";

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    const normalizedEmail = String(email).toLowerCase().trim();

    const user = await prisma.userAccount.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    if (user.status === "BANNED") {
      return NextResponse.json({ error: "This account has been banned" }, { status: 403 });
    }

    const isValid = await comparePassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const needsVerification = user.role !== "ADMIN" && !user.emailVerified;

    if (needsVerification) {
      const codeExpired =
        !user.emailVerifyCode ||
        !user.emailVerifyExpiresAt ||
        user.emailVerifyExpiresAt.getTime() < Date.now();

      if (codeExpired) {
        const verifyCode = String(Math.floor(100000 + Math.random() * 900000));
        const verifyExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

        await prisma.userAccount.update({
          where: { id: user.id },
          data: {
            emailVerifyCode: verifyCode,
            emailVerifyExpiresAt: verifyExpiresAt,
          },
        });

        const safeName = user.name.replace(/[<>&"]/g, "");
        await sendTransactionalEmail({
          to: user.email,
          subject: "Verify your iSkolarium Gmail address",
          html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#F8FAFC;border-radius:16px;"><h2 style="color:#0A4DA2;margin:0 0 8px;">Verify your Gmail</h2><p style="font-size:14px;color:#334155;">Hi ${safeName}, enter this 6-digit code in iSkolarium to verify your account:</p><div style="font-size:32px;font-weight:800;letter-spacing:6px;color:#0F172A;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:12px;padding:14px;text-align:center;margin:16px 0;">${verifyCode}</div><p style="font-size:12px;color:#64748B;">This code expires in 15 minutes.</p></div>`,
          text: `Hi ${user.name}, your iSkolarium verification code is: ${verifyCode} (expires in 15 minutes).`,
        });
      }
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      hasSelectedRole: user.hasSelectedRole,
      emailVerified: user.role === "ADMIN" ? true : user.emailVerified,
    });

    const response = NextResponse.json({
      requiresVerification: needsVerification,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        hasSelectedRole: user.hasSelectedRole,
        emailVerified: user.emailVerified,
        verificationStatus: user.verificationStatus,
      },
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
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
