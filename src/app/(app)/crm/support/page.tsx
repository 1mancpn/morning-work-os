import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { SupportManager } from "@/components/crm/support/support-manager";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  // ป้องกันชั้นที่สอง (ไม่พึ่ง layout อย่างเดียว ตาม convention ของโปรเจกต์)
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const sp = await searchParams;

  const [rows, customers, users] = await Promise.all([
    prisma.supportCase.findMany({
      include: {
        customer: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } }),
  ]);

  const cases = rows.map((c) => ({
    id: c.id,
    subject: c.subject,
    description: c.description,
    category: c.category,
    channel: c.channel,
    priority: c.priority,
    status: c.status,
    customerId: c.customerId,
    assigneeId: c.assigneeId,
    customer: c.customer,
    assignee: c.assignee,
    firstResponseDue: c.firstResponseDue ? c.firstResponseDue.toISOString() : null,
    firstRespondedAt: c.firstRespondedAt ? c.firstRespondedAt.toISOString() : null,
    resolutionDue: c.resolutionDue ? c.resolutionDue.toISOString() : null,
    resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
    closedAt: c.closedAt ? c.closedAt.toISOString() : null,
    slaBreached: c.slaBreached,
    createdAt: c.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="ซัพพอร์ต & SLA" description="ติดตามเคสลูกค้าและเฝ้าระวัง SLA แต่ละช่องทาง" />
      <SupportManager cases={cases} customers={customers} users={users} initialView={sp.view} />
    </div>
  );
}
