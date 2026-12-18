import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

// รับสมัครงานเป็นงานฝั่ง HR/ผู้บริหาร — เห็นเฉพาะ CEO/ADMIN
export default async function RecruitLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "CEO" && session.user.role !== "ADMIN") redirect("/dashboard");
  return <>{children}</>;
}
