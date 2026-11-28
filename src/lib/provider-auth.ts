import { prisma } from "./prisma";
import { getCurrentUser } from "./auth";

export type ProviderAuthResult =
  | { ok: true; userId: string; role: string }
  | { ok: false; status: number; error: string };

/**
 * Resolves the session user and re-reads their role from the database so a
 * stale JWT role claim can never grant provider access after a role change.
 */
export async function requireProvider(): Promise<ProviderAuthResult> {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const freshUser = await prisma.userAccount.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, role: true, status: true },
  });

  if (!freshUser) {
    return { ok: false, status: 404, error: "User not found" };
  }

  if (freshUser.role !== "PROVIDER" && freshUser.role !== "ADMIN") {
    return { ok: false, status: 403, error: "Forbidden. Provider or Admin privileges required." };
  }

  return { ok: true, userId: freshUser.id, role: freshUser.role };
}

/** Development-only detail on top of a generic error message. */
export function devError(error: unknown): string | undefined {
  if (process.env.NODE_ENV !== "development") return undefined;
  return error instanceof Error ? error.message : String(error);
}
