import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { ActivityManager } from "@/components/crm/activities/activity-manager";

export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  // ป้องกันชั้นที่สอง (ไม่พึ่ง layout อย่างเดียว ตาม convention ของโปรเจกต์)
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const sp = await searchParams;

  const [rows, customers, deals, users] = await Promise.all([
    prisma.crmActivity.findMany({
      include: {
        deal: { select: { id: true, title: true } },
        customer: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, email: true, image: true } },
      },
      orderBy: [{ done: "asc" }, { dueAt: "asc" }],
    }),
    prisma.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.deal.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, title: true } }),
    prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } }),
  ]);

  const activities = rows.map((a) => ({
    id: a.id,
    type: a.type,
    subject: a.subject,
    body: a.body,
    dueAt: a.dueAt ? a.dueAt.toISOString() : null,
    done: a.done,
    doneAt: a.doneAt ? a.doneAt.toISOString() : null,
    customerId: a.customerId,
    dealId: a.dealId,
    assigneeId: a.assigneeId,
    customer: a.customer,
    deal: a.deal,
    assignee: a.assignee,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="กิจกรรม" description="ติดตามงาน นัดหมาย และกิจกรรมติดต่อลูกค้า" />
      <ActivityManager activities={activities} customers={customers} deals={deals} users={users} initialView={sp.view} />
    </div>
  );
}
