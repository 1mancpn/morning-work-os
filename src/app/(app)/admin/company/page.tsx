import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { OptionsManager } from "@/components/admin/options-manager";
import { HolidayManager } from "@/components/admin/holiday-manager";
import { KpiTargetForm } from "@/components/ceo/kpi-target-form";
import { getKpiTargets } from "@/lib/kpi";
import { CompanyGoalsBoard } from "@/components/company/company-goals-board";
import { AnnouncementsList } from "@/components/company/announcements-list";
import { CreateAnnouncementDialog } from "@/components/company/create-announcement-dialog";
import { CreateCompanyGoalDialog } from "@/components/company/create-company-goal-dialog";
import { Megaphone, Target, Briefcase, PartyPopper, Gauge } from "lucide-react";

export default async function AdminCompanyPage() {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const [goals, announcements, users, positions, departments, holidays, globalTarget, kpiDefaults] =
    await Promise.all([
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
      prisma.position.findMany({ orderBy: { order: "asc" } }),
      prisma.department.findMany({ orderBy: { order: "asc" } }),
      prisma.companyHoliday.findMany({
        where: { date: { gte: new Date(new Date().getFullYear(), 0, 1) } },
        orderBy: { date: "asc" },
      }),
      prisma.kpiTarget.findFirst({ where: { userId: null } }),
      getKpiTargets(""),
    ]);

  return (
    <div className="space-y-10">
      <PageHeader emoji="briefcase" title="จัดการบริษัท" description="ประกาศ · เป้าหมาย · โครงสร้าง · KPI defaults (สำหรับ CEO/ADMIN)" />

      {/* 1. Announcements — most frequent */}
      <Section icon={Megaphone} title="ประกาศ" description="สิ่งที่อยากบอกทุกคน (ส่ง LINE + In-app)">
        <div className="mb-3 flex justify-end">
          <CreateAnnouncementDialog />
        </div>
        <AnnouncementsList announcements={announcements} unreadIds={new Set()} isAdmin />
      </Section>

      {/* 2. Company Goals — periodic */}
      <Section icon={Target} title="เป้าหมายบริษัท" description="ทุกคนเห็นใน /company">
        <div className="mb-3 flex justify-end">
          <CreateCompanyGoalDialog users={users} />
        </div>
        <CompanyGoalsBoard goals={goals} isAdmin users={users} />
      </Section>

      {/* 3. Org Lookups */}
      <Section icon={Briefcase} title="โครงสร้างตำแหน่ง" description="ใช้ตอน onboarding + แก้โปรไฟล์">
        <div className="grid gap-4 md:grid-cols-2">
          <OptionsManager kind="position" title="ตำแหน่ง" items={positions} />
          <OptionsManager kind="department" title="แผนก" items={departments} />
        </div>
      </Section>

      {/* 4. Holidays */}
      <Section icon={PartyPopper} title="วันหยุดบริษัท" description="แสดงในปฏิทิน + ยกเว้นจาก Attendance KPI">
        <HolidayManager holidays={holidays} />
      </Section>

      {/* 5. KPI Defaults */}
      <Section icon={Gauge} title="KPI Defaults" description="ค่าเริ่มต้นสำหรับทุกคน (admin แก้รายคนได้จาก /ceo/people/[id])">
        <div className="max-w-xl">
          <KpiTargetForm userId={null} initial={kpiDefaults} hasOverride={!!globalTarget} />
        </div>
      </Section>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-4 flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
          <Icon className="size-4 text-muted-foreground" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
