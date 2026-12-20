import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { CompanyGoalsBoard } from "@/components/company/company-goals-board";
import { AnnouncementsList } from "@/components/company/announcements-list";
import { markAllAnnouncementsRead } from "@/lib/actions/company-read";

export default async function CompanyPage() {
  const session = await auth();
  const userId = session!.user.id;

  const [goals, announcements, users, reads] = await Promise.all([
    prisma.companyGoal.findMany({
      orderBy: [{ order: "asc" }, { periodEnd: "asc" }],
    }),
    prisma.announcement.findMany({
      orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
      take: 50,
    }),
    prisma.user.findMany({
      where: { active: true, status: "APPROVED" },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
    prisma.announcementRead.findMany({
      where: { userId },
      select: { announcementId: true },
    }),
  ]);

  const readIds = new Set(reads.map((r) => r.announcementId));
  await markAllAnnouncementsRead(userId, announcements.map((a) => a.id));

  return (
    <div className="space-y-10">
      <PageHeader
        emoji="star"
        title="บริษัท"
        description="เป้าหมายของบริษัท · ประกาศทั่วถึง · สิ่งที่กำลังทำอยู่ + กำลังจะทำ"
      />

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">🎯 เป้าหมายบริษัท</h2>
        <CompanyGoalsBoard goals={goals} isAdmin={false} users={users} />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">📢 ประกาศ</h2>
        <AnnouncementsList announcements={announcements} unreadIds={new Set([...readIds])} isAdmin={false} />
      </section>
    </div>
  );
}
