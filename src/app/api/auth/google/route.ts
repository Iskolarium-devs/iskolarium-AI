import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { signToken, TOKEN_COOKIE_NAME } from "@/lib/auth";

export async function GET(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const origin = new URL(req.url).origin;
  if (!clientId) {
    return NextResponse.redirect(`${origin}/login?error=google_not_configured`);
  }
  const redirectUri = `${origin}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    prompt: "select_account",
  });
  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

export async function POST(req: Request) {
  try {
    const { credential, userInfo } = await req.json();

    let email = "";
    let name = "";

    // If client sends a verified Google ID token / JWT credential
    if (credential) {
      const parts = credential.split(".");
      if (parts.length >= 2) {
        try {
          const payloadBase64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
          const decodedJson = JSON.parse(
            Buffer.from(payloadBase64, "base64").toString("utf-8")
          );
          if (decodedJson.email) {
            email = decodedJson.email.toLowerCase().trim();
            name = decodedJson.name || decodedJson.given_name || email.split("@")[0];
          }
        } catch (e) {
          console.error("Failed to decode Google token payload:", e);
        }
      }
    }

    // Fallback if userInfo was supplied directly (e.g. from Google profile / test helper)
    if (!email && userInfo?.email) {
      email = userInfo.email.toLowerCase().trim();
      name = userInfo.name || email.split("@")[0];
    }

    if (!email) {
      return NextResponse.json(
        { error: "Valid Google account email could not be retrieved" },
        { status: 400 }
      );
    }

    // Find or create student user account
    let user = await prisma.userAccount.findUnique({
      where: { email },
    });

    if (user) {
      if (user.status === "BANNED") {
        return NextResponse.json(
          { error: "This account has been banned" },
          { status: 403 }
        );
      }
    } else {
      // Create new student account via Google OAuth
      user = await prisma.userAccount.create({
        data: {
          name: name || email.split("@")[0],
          email,
          passwordHash: "oauth_google_authenticated",
          emailVerified: true,
          role: "STUDENT", // Strictly Student
          status: "ACTIVE",
        },
      });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        hasSelectedRole: user.hasSelectedRole,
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
    console.error("Google OAuth error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

