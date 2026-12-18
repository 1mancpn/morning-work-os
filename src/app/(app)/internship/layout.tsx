import { requireActiveUser, ADMIN_ROLES } from "@/lib/auth-guard";

export default async function InternshipLayout({ children }: { children: React.ReactNode }) {
  await requireActiveUser(ADMIN_ROLES);
  return <>{children}</>;
}
