import { requireRole } from "@/lib/role-guard";
import { ProviderPortalClient } from "@/components/provider/ProviderPortalClient";

export default async function ProviderPage() {
  await requireRole(["PROVIDER"]);
  return <ProviderPortalClient />;
}
