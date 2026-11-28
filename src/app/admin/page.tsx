import { requireRole } from "@/lib/role-guard";
import { AdminConsoleClient } from "@/components/admin/AdminConsoleClient";

export default async function AdminPage() {
  const adminUser = await requireRole(["ADMIN"]);
  return <AdminConsoleClient currentAdminId={adminUser.id} />;
}
