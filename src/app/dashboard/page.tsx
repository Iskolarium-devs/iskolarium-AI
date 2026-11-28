/**
 * /dashboard — STUDENT world entry point.
 *
 * The full Scholar Command Center dashboard currently lives at the root route ("/").
 * This server component redirects authenticated STUDENT users there,
 * keeping the existing UX intact while the middleware enforces role guards.
 *
 * Phase 3 will migrate the dashboard markup here.
 */
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/role-guard";

export default async function DashboardPage() {
  // Middleware already blocks non-STUDENT roles, but re-assert here for safety.
  await requireRole(["STUDENT"]);

  // The authenticated Scholar Command Center is currently rendered at "/".
  redirect("/");
}
