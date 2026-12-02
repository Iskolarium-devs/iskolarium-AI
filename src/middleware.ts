import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const TOKEN_COOKIE_NAME = "skolarium_token";
const JWT_SECRET = process.env.JWT_SECRET || "default-insecure-secret";

// Decode base64url string to Uint8Array
function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

// Verify JWT signature using native Web Crypto API (HMAC-SHA256)
async function verifyJwt(token: string): Promise<{ userId: string; email: string; role: string; hasSelectedRole?: boolean; emailVerified?: boolean } | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;
    const encoder = new TextEncoder();
    const data = encoder.encode(`${headerB64}.${payloadB64}`);
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const signature = base64UrlToUint8Array(signatureB64);
    const isValid = await crypto.subtle.verify("HMAC", key, signature, data);
    if (!isValid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(payloadJson);

    // Check expiration if present
    if (payload.exp && Date.now() >= payload.exp * 1000) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Helper: resolve token once
  const token = request.cookies.get(TOKEN_COOKIE_NAME)?.value;
  const payload = token ? await verifyJwt(token) : null;

  // ── /verify-email — authenticated unverified users only ──────────────────
  if (pathname.startsWith("/verify-email")) {
    if (!payload) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (payload.role === "ADMIN") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    if (payload.emailVerified === true) {
      const nextUrl = !payload.hasSelectedRole
        ? "/onboarding/role"
        : payload.role === "PROVIDER"
          ? "/provider"
          : "/";
      return NextResponse.redirect(new URL(nextUrl, request.url));
    }
    return NextResponse.next();
  }

  // ── Lockdown: Force Gmail verification before onboarding or app access ───
  if (
    payload &&
    payload.role !== "ADMIN" &&
    payload.emailVerified === false &&
    !pathname.startsWith("/verify-email") &&
    !pathname.startsWith("/api") &&
    pathname !== "/login" &&
    pathname !== "/register"
  ) {
    return NextResponse.redirect(new URL("/verify-email", request.url));
  }

  // ── Lockdown: Force role selection before accessing any app page ──────────
  if (
    payload &&
    payload.role !== "ADMIN" &&
    payload.hasSelectedRole === false &&
    !pathname.startsWith("/onboarding") &&
    !pathname.startsWith("/api") &&
    pathname !== "/login" &&
    pathname !== "/register"
  ) {
    return NextResponse.redirect(new URL("/onboarding/role", request.url));
  }

  // ── Redirect PROVIDER away from STUDENT routes (/, /dashboard, /trackers) ───
  if (payload?.role === "PROVIDER") {
    if (
      pathname === "/" ||
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/trackers")
    ) {
      return NextResponse.redirect(new URL("/provider", request.url));
    }
  }

  // ── Redirect ADMIN away from STUDENT/PROVIDER routes (/, /dashboard, /trackers, /provider) ───
  if (payload?.role === "ADMIN") {
    if (
      pathname === "/" ||
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/trackers") ||
      pathname.startsWith("/provider")
    ) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
  }

  // ── /dashboard — authenticated STUDENT (or fallback for any role) ──────────
  if (pathname.startsWith("/dashboard")) {
    if (!payload) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    // PROVIDER users belong in /provider, not /dashboard
    if (payload.role === "PROVIDER") {
      return NextResponse.redirect(new URL("/provider", request.url));
    }
    // ADMIN users belong in /admin
    if (payload.role === "ADMIN") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  // ── /trackers — STUDENT only ──────────────────────────────────────────────
  if (pathname.startsWith("/trackers")) {
    if (!payload) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (payload.role !== "STUDENT") {
      const fallback = payload.role === "ADMIN" ? "/admin" : "/provider";
      return NextResponse.redirect(new URL(fallback, request.url));
    }
    return NextResponse.next();
  }

  // ── /provider — PROVIDER role only ────────────────────────────────────────
  if (pathname.startsWith("/provider")) {
    if (!payload) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (payload.role !== "PROVIDER") {
      // Students → their dashboard; Admins → admin panel
      const fallback = payload.role === "ADMIN" ? "/admin" : "/dashboard";
      return NextResponse.redirect(new URL(fallback, request.url));
    }
    return NextResponse.next();
  }

  // ── /onboarding — authenticated non-admin users ──────────────────────────
  if (pathname.startsWith("/onboarding")) {
    if (!payload) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (payload.role === "ADMIN") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  // ── /forum — authenticated users only ────────────────────────────────────
  if (pathname.startsWith("/forum")) {
    if (!token) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (!payload) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // ── /admin — ADMIN role only (except /admin/login) ────────────────────────
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!token) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    if (!payload || payload.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/trackers/:path*",
    "/groups/:path*",
    "/messages/:path*",
    "/profile/:path*",
    "/scholars/:path*",
    "/rewards/:path*",
    "/pulse/:path*",
    "/provider/:path*",
    "/verify-email/:path*",
    "/onboarding/:path*",
    "/forum/:path*",
    "/admin/:path*",
  ],
};
