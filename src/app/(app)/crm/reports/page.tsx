import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { CrmCharts } from "@/components/crm/reports/crm-charts";
import {
  pipelineByStage,
  forecast,
  winLoss,
  wonRevenueByMonth,
  slaCompliance,
  activitiesByOwner,
} from "@/lib/crm/reports";

export default async function CrmReportsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const [pipeline, fc, wl, wonByMonth, sla, byOwner] = await Promise.all([
    pipelineByStage(),
    forecast(),
    winLoss(),
    wonRevenueByMonth(),
    slaCompliance(),
    activitiesByOwner(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="รายงาน" description="กราฟและสถิติเชิงลึกของ CRM" />
      <CrmCharts data={{ pipeline, forecast: fc, winLoss: wl, wonByMonth, sla, byOwner }} />
    </div>
  );
}
