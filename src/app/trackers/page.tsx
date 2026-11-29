import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { TrackersClient } from "@/components/trackers/TrackersClient";

export default async function TrackersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "PROVIDER") redirect("/provider");
  if (user.role === "ADMIN") redirect("/admin");

  return <TrackersClient />;
}