import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { HomeClient } from "@/components/home/HomeClient";
import { LandingPage } from "@/components/landing/LandingPage";

export default async function HomePage() {
  const user = await getCurrentUser();

  // Unauthenticated visitors see the dedicated public landing page.
  if (!user) return <LandingPage />;

  // Strict role isolation: PROVIDER and ADMIN land in their own portals.
  if (user.role !== "ADMIN" && !user.hasSelectedRole) redirect("/onboarding/role");
  if (user.role === "PROVIDER") redirect("/provider");
  if (user.role === "ADMIN") redirect("/admin");

  return <HomeClient />;
}
