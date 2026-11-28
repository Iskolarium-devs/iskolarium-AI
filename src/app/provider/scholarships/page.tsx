import { requireRole } from "@/lib/role-guard";
import { ProviderScholarshipsClient } from "@/components/provider/ProviderScholarshipsClient";

export default async function ProviderScholarshipsPage() {
  await requireRole(["PROVIDER"]);
  return <ProviderScholarshipsClient />;
}
