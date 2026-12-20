import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { DealManager } from "@/components/crm/deals/deal-manager";

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const sp = await searchParams;

  const [dealRows, stageRows, customerRows, userRows] = await Promise.all([
    prisma.deal.findMany({
      include: {
        customer: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true, email: true, image: true } },
        stage: { select: { id: true, label: true, color: true, order: true } },
      },
      orderBy: [{ stage: { order: "asc" } }, { updatedAt: "desc" }],
    }),
    prisma.pipelineStage.findMany({ where: { isActive: true }, orderBy: { order: "asc" } }),
    prisma.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } }),
  ]);

  const deals = dealRows.map((d) => ({
    id: d.id,
    title: d.title,
    customerId: d.customerId,
    customer: d.customer,
    stageId: d.stageId,
    stage: d.stage,
    amount: Number(d.amount),
    probability: d.probability,
    expectedClose: d.expectedClose ? d.expectedClose.toISOString() : null,
    outcome: d.outcome,
    lostReason: d.lostReason,
    source: d.source,
    note: d.note,
    ownerId: d.ownerId,
    owner: d.owner,
  }));

  const stages = stageRows.map((s) => ({ id: s.id, label: s.label, color: s.color, order: s.order, probability: s.probability }));

  return (
    <div className="space-y-6">
      <PageHeader title="ดีล / Pipeline" description="ติดตามโอกาสการขายตามสเตจ ลากการ์ดเพื่อเลื่อนสเตจ" />
      <DealManager deals={deals} customers={customerRows} stages={stages} users={userRows} initialView={sp.view} />
    </div>
  );
}
