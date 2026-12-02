import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

const JWT_SECRET = process.env.JWT_SECRET || "default-insecure-secret";
const TOKEN_COOKIE_NAME = "skolarium_token";

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  hasSelectedRole?: boolean;
  emailVerified?: boolean;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(TOKEN_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  const user = await prisma.userAccount.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      username: true,
      name: true,
      avatarUrl: true,
      bio: true,
      scoutPoints: true,
      role: true,
      status: true,
      hasSelectedRole: true,
      verificationStatus: true,
      emailVerified: true,
      createdAt: true,
    },
  });

  if (!user || user.status === "BANNED") return null;
  return user;
}

export { TOKEN_COOKIE_NAME };

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    // This will be called from Server Components where we can redirect
    throw new Error("UNAUTHENTICATED");
  }
  return user;
}
