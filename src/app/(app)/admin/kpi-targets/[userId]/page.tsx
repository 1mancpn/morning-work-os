import { auth } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ChevronLeft } from "lucide-react";
import { getKpiTargets } from "@/lib/kpi";
import { KpiTargetForm } from "@/components/ceo/kpi-target-form";

export default async function KpiTargetPage({ params }: { params: Promise<{ userId: string }> }) {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const { userId } = await params;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
  if (!user) notFound();

  const targets = await getKpiTargets(userId);
  const userOverride = await prisma.kpiTarget.findUnique({ where: { userId } });

  return (
    <div className="max-w-xl space-y-6">
      <Link href={`/ceo/people/${userId}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> กลับ
      </Link>

      <div>
        <h1 className="text-2xl font-semibold">KPI Targets</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          สำหรับ <span className="text-foreground">{user.name ?? user.email}</span>
          {!userOverride && <span className="ml-2 text-xs text-muted-foreground">(ใช้ค่า default)</span>}
        </p>
      </div>

      <KpiTargetForm userId={userId} initial={targets} hasOverride={!!userOverride} />
    </div>
  );
}
