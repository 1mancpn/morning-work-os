import { requireActiveUser, ADMIN_ROLES } from "@/lib/auth-guard";
import { internPrisma } from "@/lib/intern-prisma";
import { PageHeader } from "@/components/layout/page-header";
import { InternHolidayManager } from "@/components/internship/holiday-manager";

export const dynamic = "force-dynamic";

export default async function InternshipHolidaysPage() {
  await requireActiveUser(ADMIN_ROLES);
  const startOfYear = new Date(new Date().getFullYear(), 0, 1);
  const holidays = await internPrisma.holiday.findMany({
    where: { date: { gte: startOfYear } },
    orderBy: { date: "asc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader emoji="partyPopper" title="วันหยุด (ฝั่งฝึกงาน)" description={`${holidays.length} วันหยุดในปีนี้`} />
      <InternHolidayManager holidays={holidays} />
    </div>
  );
}
