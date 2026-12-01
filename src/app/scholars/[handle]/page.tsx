import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { PublicScholarProfileClient } from "@/components/profile/PublicScholarProfileClient";

export default async function ScholarPublicProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { handle } = await params;

  return <PublicScholarProfileClient handle={handle} />;
}
