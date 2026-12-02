import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, signToken, TOKEN_COOKIE_NAME } from "@/lib/auth";

export async function GET(req: Request) {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  const user = await prisma.userAccount.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      email: true,
      role: true,
      hasSelectedRole: true,
      emailVerified: true,
    },
  });

  if (!user) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    hasSelectedRole: user.hasSelectedRole,
    emailVerified: user.role === "ADMIN" ? true : user.emailVerified,
  });

  const target =
    !user.emailVerified && user.role !== "ADMIN"
      ? "/verify-email"
      : !user.hasSelectedRole && user.role !== "ADMIN"
      ? "/onboarding/role"
      : user.role === "ADMIN"
        ? "/admin"
        : user.role === "PROVIDER"
          ? "/provider"
          : "/";

  const response = NextResponse.redirect(new URL(target, req.url));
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
}
