import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { RecruitManager } from "@/components/recruit/recruit-manager";

export default async function RecruitPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  // ป้องกันชั้นที่สอง (ไม่พึ่ง layout อย่างเดียว ตาม convention ของโปรเจกต์)
  if (session.user.role !== "CEO" && session.user.role !== "ADMIN") redirect("/dashboard");

  const sp = await searchParams;

  const [rows, users] = await Promise.all([
    prisma.recruitPost.findMany({
      orderBy: [{ publishAt: "desc" }, { createdAt: "desc" }],
    }),
    prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } }),
  ]);

  const items = rows.map((r) => ({
    id: r.id,
    title: r.title,
    position: r.position,
    headcount: r.headcount,
    source: r.source,
    status: r.status,
    startAt: r.startAt ? r.startAt.toISOString() : null,
    publishAt: r.publishAt ? r.publishAt.toISOString() : null,
    closeAt: r.closeAt ? r.closeAt.toISOString() : null,
    link: r.link,
    jd: r.jd,
    note: r.note,
    responsibleId: r.responsibleId,
    reviewerId: r.reviewerId,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="รับสมัครงาน" description="วางแผน ตรวจ และติดตามประกาศรับสมัครงานแต่ละช่องทาง" />
      <RecruitManager items={items} users={users} initialView={sp.view} />
    </div>
  );
}
