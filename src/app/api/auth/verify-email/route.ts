import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, signToken, TOKEN_COOKIE_NAME } from "@/lib/auth";
import { sendTransactionalEmail } from "@/lib/email";

function resolvePostVerifyRedirect(role: string, hasSelectedRole: boolean): string {
  if (role === "ADMIN") return "/admin";
  if (!hasSelectedRole) return "/onboarding/role";
  return role === "PROVIDER" ? "/provider" : "/";
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const { code } = await req.json();
    const cleaned = String(code || "").trim();
    if (!/^\d{6}$/.test(cleaned)) {
      return NextResponse.json({ error: "Please enter a valid 6-digit code." }, { status: 400 });
    }

    const account = await prisma.userAccount.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        role: true,
        hasSelectedRole: true,
        emailVerified: true,
        emailVerifyCode: true,
        emailVerifyExpiresAt: true,
      },
    });

    if (!account) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    if (!account.emailVerified) {
      if (
        !account.emailVerifyCode ||
        account.emailVerifyCode !== cleaned ||
        !account.emailVerifyExpiresAt ||
        account.emailVerifyExpiresAt.getTime() < Date.now()
      ) {
        return NextResponse.json({ error: "Invalid or expired verification code." }, { status: 400 });
      }

      await prisma.userAccount.update({
        where: { id: user.id },
        data: {
          emailVerified: true,
          emailVerifyCode: null,
          emailVerifyExpiresAt: null,
        },
      });
    }

    const token = signToken({
      userId: account.id,
      email: account.email,
      role: account.role,
      hasSelectedRole: account.hasSelectedRole,
      emailVerified: true,
    });

    const redirectTo = resolvePostVerifyRedirect(account.role, account.hasSelectedRole);
    const response = NextResponse.json({
      ok: true,
      emailVerified: true,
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
    console.error("Verify email POST error:", error);
    return NextResponse.json({ error: "Failed to verify email." }, { status: 500 });
  }
}

export async function PUT() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (user.emailVerified) {
      return NextResponse.json({ ok: true, alreadyVerified: true });
    }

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
    const result = await sendTransactionalEmail({
      to: user.email,
      subject: "Your new iSkolarium verification code",
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#F8FAFC;border-radius:16px;"><h2 style="color:#0A4DA2;margin:0 0 8px;">Verify your Gmail</h2><p style="font-size:14px;color:#334155;">Hi ${safeName}, here is your new 6-digit verification code:</p><div style="font-size:32px;font-weight:800;letter-spacing:6px;color:#0F172A;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:12px;padding:14px;text-align:center;margin:16px 0;">${verifyCode}</div><p style="font-size:12px;color:#64748B;">This code expires in 15 minutes.</p></div>`,
      text: `Hi ${user.name}, your new iSkolarium verification code is: ${verifyCode} (expires in 15 minutes).`,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("Resend verification PUT error:", error);
    return NextResponse.json({ error: "Failed to resend verification code." }, { status: 500 });
  }
}
