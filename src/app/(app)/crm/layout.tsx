import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm-access";
import { redirect } from "next/navigation";

// CRM เห็นเฉพาะ CEO ก่อน (ค่อยขยายสิทธิ์ทีหลัง) — ป้องกันชั้น layout, ทุก action re-check เองด้วย
export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");
  return <>{children}</>;
}
