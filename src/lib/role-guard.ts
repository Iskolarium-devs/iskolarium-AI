/**
 * role-guard.ts
 * Server-side helpers for role-based access control.
 * Import in Server Components or API Route Handlers — NOT in Client Components.
 */
import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";

export type UserRole = "STUDENT" | "PROVIDER" | "ADMIN";

/** Canonical home route per role. */
export const ROLE_HOME: Record<UserRole, string> = {
  STUDENT: "/dashboard",
  PROVIDER: "/provider",
  ADMIN: "/admin",
};

/**
 * Returns the current user or redirects to /login.
 * Use in any Server Component or Route Handler that requires authentication.
 */
export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Returns the current user only if they have one of the allowed roles;
 * otherwise redirects to their canonical role home.
 *
 * @example
 *   // In a /provider Server Component:
 *   const user = await requireRole(["PROVIDER"]);
 */
export async function requireRole(allowedRoles: UserRole[]) {
  const user = await requireAuth();
  if (user.role !== "ADMIN" && !user.hasSelectedRole) {
    redirect("/onboarding/role");
  }
  const role = user.role as UserRole;
  if (!allowedRoles.includes(role)) {
    redirect(ROLE_HOME[role] ?? "/");
  }
  return user;
}

/**
 * Redirects the authenticated user to their canonical home route.
 * Call right after login/register to land the user in the correct world.
 */
export async function redirectToRoleHome() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const home = ROLE_HOME[user.role as UserRole] ?? "/dashboard";
  redirect(home);
}
