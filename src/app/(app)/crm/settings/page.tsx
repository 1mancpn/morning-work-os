import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { StageSettings, type StageRow } from "@/components/crm/settings/stage-settings";
import { SlaSettings, type SlaRow } from "@/components/crm/settings/sla-settings";

export default async function CrmSettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const [stages, policies] = await Promise.all([
    prisma.pipelineStage.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
      include: { _count: { select: { deals: true } } },
    }),
    prisma.slaPolicy.findMany({ orderBy: { firstResponseMin: "asc" } }),
  ]);

  const stageRows: StageRow[] = stages.map((s) => ({
    id: s.id,
    label: s.label,
    color: s.color,
    probability: s.probability,
    dealCount: s._count.deals,
  }));

  const policyRows: SlaRow[] = policies.map((p) => ({
    priority: p.priority,
    name: p.name,
    firstResponseMin: p.firstResponseMin,
    resolutionMin: p.resolutionMin,
    isActive: p.isActive,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="ตั้งค่า CRM" description="จัดการสเตจไปป์ไลน์การขายและนโยบาย SLA ของเคสซัพพอร์ต" />
      <StageSettings stages={stageRows} />
      <SlaSettings policies={policyRows} />
    </div>
  );
}
