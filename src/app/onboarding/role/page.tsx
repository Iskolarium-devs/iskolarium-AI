import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAuth, ROLE_HOME, type UserRole } from "@/lib/role-guard";
import { RoleOnboardingClient } from "@/components/onboarding/RoleOnboardingClient";

export default async function RoleOnboardingPage() {
  const sessionUser = await requireAuth();

  if (sessionUser.role === "ADMIN") {
    redirect("/admin");
  }

  const user = await prisma.userAccount.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      hasSelectedRole: true,
      verificationStatus: true,
      organizationName: true,
      organizationType: true,
      officialWebsiteUrl: true,
      verificationProofUrl: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  const canResubmitProvider =
    user.role === "PROVIDER" && user.verificationStatus === "REJECTED";

  if (user.hasSelectedRole && !canResubmitProvider) {
    redirect(ROLE_HOME[user.role as UserRole] ?? "/dashboard");
  }

  return (
    <RoleOnboardingClient
      userName={user.name}
      userEmail={user.email}
      initialRole={user.role}
      initialVerificationStatus={user.verificationStatus}
      initialOrgName={user.organizationName}
      initialOrgType={user.organizationType}
      initialWebsiteUrl={user.officialWebsiteUrl}
      initialProofUrl={user.verificationProofUrl}
    />
  );
}
