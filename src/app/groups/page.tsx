import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { GroupsClient } from "@/components/groups/GroupsClient";

export default async function GroupsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return <GroupsClient />;
}
