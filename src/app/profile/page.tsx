import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ScholarProfileHub } from "@/components/profile/ScholarProfileHub";
import {
  StudentProfileClient,
  ProviderProfileClient,
  AdminProfileClient,
} from "@/components/profile/ProfileClients";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.role === "PROVIDER") {
    return <ProviderProfileClient user={user} />;
  }

  if (user.role === "ADMIN") {
    return <AdminProfileClient user={user} />;
  }

  return <ScholarProfileHub user={user} />;
}
