import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { signToken, TOKEN_COOKIE_NAME } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const { searchParams, origin } = new URL(req.url);
    const code = searchParams.get("code");
    const error = searchParams.get("error");

    if (error || !code) {
      const redirectUrl = new URL("/login?error=" + encodeURIComponent(error || "Google authorization failed"), origin);
      return NextResponse.redirect(redirectUrl);
    }

    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = `${origin}/api/auth/google/callback`;

    if (!clientId || !clientSecret) {
      const redirectUrl = new URL("/login?error=" + encodeURIComponent("Google OAuth credentials not configured on server"), origin);
      return NextResponse.redirect(redirectUrl);
    }

    // Exchange authorization code for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      const errData = await tokenRes.text();
      console.error("Token exchange failed:", errData);
      const redirectUrl = new URL("/login?error=" + encodeURIComponent("Failed to exchange Google authorization code"), origin);
      return NextResponse.redirect(redirectUrl);
    }

    const tokenData = await tokenRes.json();
    const idToken = tokenData.id_token;
    let email = "";
    let name = "";

    if (idToken) {
      const parts = idToken.split(".");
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
          console.error("Failed to decode ID token:", e);
        }
      }
    }

    // If no email in id_token, fetch from userinfo endpoint with access_token
    if (!email && tokenData.access_token) {
      const userinfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (userinfoRes.ok) {
        const profile = await userinfoRes.json();
        email = profile.email?.toLowerCase().trim();
        name = profile.name || email.split("@")[0];
      }
    }

    if (!email) {
      const redirectUrl = new URL("/login?error=" + encodeURIComponent("Could not retrieve email from Google"), origin);
      return NextResponse.redirect(redirectUrl);
    }

    // Find or create student user account
    let user = await prisma.userAccount.findUnique({
      where: { email },
    });

    if (user) {
      if (user.status === "BANNED") {
        const redirectUrl = new URL("/login?error=" + encodeURIComponent("This account has been banned"), origin);
        return NextResponse.redirect(redirectUrl);
      }
      if (!user.emailVerified) {
        user = await prisma.userAccount.update({
          where: { id: user.id },
          data: {
            emailVerified: true,
            emailVerifyCode: null,
            emailVerifyExpiresAt: null,
          },
        });
      }
    } else {
      user = await prisma.userAccount.create({
        data: {
          name: name || email.split("@")[0],
          email,
          passwordHash: "oauth_google_authenticated",
          emailVerified: true,
          role: "STUDENT",
          status: "ACTIVE",
        },
      });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      hasSelectedRole: user.hasSelectedRole,
      emailVerified: true,
    });

    const destination =
      user.role === "ADMIN"
        ? "/admin"
        : !user.hasSelectedRole
          ? "/onboarding/role"
          : user.role === "PROVIDER"
            ? "/provider"
            : "/dashboard";

    const response = NextResponse.redirect(new URL(destination, origin));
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
    console.error("Google OAuth callback error:", error);
    const origin = new URL(req.url).origin;
    return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent("Internal authentication error"), origin));
  }
}

