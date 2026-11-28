import { requireRole } from "@/lib/role-guard";
import { GatekeeperAtsClient } from "@/components/provider/GatekeeperAtsClient";

export default async function ProviderScholarshipApplicationsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["PROVIDER"]);
  const { id } = await params;

  return <GatekeeperAtsClient scholarshipId={id} />;
}
