import { requireActiveUser } from "@/lib/auth-guard";
import { PageHeader } from "@/components/layout/page-header";
import { CalendarView } from "@/components/calendar/calendar-view";

export default async function CalendarPage() {
  await requireActiveUser();
  return (
    <div className="space-y-6">
      <PageHeader title="ปฏิทิน" description="เชื่อมกับ Google Calendar ของคุณ" />
      <CalendarView />
    </div>
  );
}
