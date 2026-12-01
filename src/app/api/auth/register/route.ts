import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, signToken, TOKEN_COOKIE_NAME } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const { name, username, email, password } = await req.json();

    if (!name || !username || !email || !password) {
      return NextResponse.json({ error: "Name, username, email, and password are required" }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedUsername = String(username).trim().replace(/^@/, "").toLowerCase();

    if (!/^[a-z0-9_]{3,24}$/.test(normalizedUsername)) {
      return NextResponse.json(
        { error: "Username must be 3–24 characters using only lowercase letters, numbers, or underscores." },
        { status: 400 }
      );
    }

    const existingUsername = await prisma.userAccount.findUnique({
      where: { username: normalizedUsername },
    });
    if (existingUsername) {
      return NextResponse.json({ error: "That @username is already taken. Try another one." }, { status: 409 });
    }

    const existingUser = await prisma.userAccount.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return NextResponse.json({ error: "Email is already registered" }, { status: 409 });
    }

    // Public registration strictly creates STUDENT accounts
    const userRole = "STUDENT";
    const passwordHash = await hashPassword(password);

    const newUser = await prisma.userAccount.create({
      data: {
        name,
        email: normalizedEmail,
        username: normalizedUsername,
        passwordHash,
        role: userRole,
        status: "ACTIVE",
      },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        role: true,
        status: true,
      },
    });

    const token = signToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role,
      hasSelectedRole: false,
    });

    const response = NextResponse.json({ user: newUser }, { status: 201 });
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
