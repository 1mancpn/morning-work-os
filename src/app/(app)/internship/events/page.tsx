import { requireActiveUser, ADMIN_ROLES } from "@/lib/auth-guard";
import { internPrisma } from "@/lib/intern-prisma";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatThaiDate, formatTime } from "@/lib/utils";
import { CalendarDays } from "lucide-react";
import { CreateOrgEventDialog } from "@/components/internship/create-org-event-dialog";
import { DeleteOrgEventButton } from "@/components/internship/delete-org-event-button";

export const dynamic = "force-dynamic";

const TYPE_META: Record<string, { label: string; tone: string; emoji: string }> = {
  ADVISOR_VISIT: { label: "อาจารย์นิเทศ", tone: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300", emoji: "🎓" },
  DEADLINE: { label: "Deadline", tone: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300", emoji: "⏰" },
  MEETING: { label: "ประชุม", tone: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", emoji: "💬" },
  ANNOUNCEMENT: { label: "ประกาศ", tone: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300", emoji: "📢" },
  OTHER: { label: "อื่นๆ", tone: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", emoji: "📅" },
};

export default async function InternshipEventsPage() {
  await requireActiveUser(ADMIN_ROLES);
  const now = new Date();
  const [cohorts, interns] = await Promise.all([
    internPrisma.internCohort.findMany({
      where: { active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    internPrisma.user.findMany({
      where: { role: "INTERN", status: "APPROVED" },
      select: { id: true, name: true, nickname: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const [upcoming, past] = await Promise.all([
    internPrisma.orgEvent.findMany({
      where: { startAt: { gte: now } },
      include: { cohort: { select: { name: true } } },
      orderBy: { startAt: "asc" },
      take: 50,
    }),
    internPrisma.orgEvent.findMany({
      where: { startAt: { lt: now } },
      include: { cohort: { select: { name: true } } },
      orderBy: { startAt: "desc" },
      take: 20,
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="calendar"
        title="Events — กิจกรรมการฝึกงาน"
        description={`${upcoming.length} กำลังจะมาถึง · ${past.length} ผ่านไปแล้ว`}
        actions={<CreateOrgEventDialog cohorts={cohorts} interns={interns} />}
      />

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">กำลังจะมาถึง</h2>
        {upcoming.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-8 text-center">
            <CalendarDays className="size-10 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">ไม่มี event ที่กำลังจะมาถึง</p>
          </div>
        ) : (
          <div className="space-y-2">
            {upcoming.map((e) => <EventRow key={e.id} event={e} />)}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">ผ่านไปแล้ว</h2>
          <div className="space-y-2 opacity-60">
            {past.map((e) => <EventRow key={e.id} event={e} />)}
          </div>
        </section>
      )}
    </div>
  );
}

type Event = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  startAt: Date;
  endAt: Date | null;
  cohort: { name: string } | null;
};

function EventRow({ event }: { event: Event }) {
  const meta = TYPE_META[event.type] ?? TYPE_META.OTHER;
  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-tint/10 bg-tint/5 text-xl">
            {meta.emoji}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-medium">{event.title}</span>
              <Badge variant="outline" className={`text-[10px] ${meta.tone}`}>{meta.label}</Badge>
              {event.cohort && (
                <Badge variant="outline" className="border-tint/10 bg-tint/5 text-[10px]">
                  {event.cohort.name}
                </Badge>
              )}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {formatThaiDate(event.startAt)} {formatTime(event.startAt)}
              {event.endAt && ` - ${formatTime(event.endAt)}`}
            </div>
            {event.description && <p className="mt-1 text-xs text-muted-foreground">{event.description}</p>}
          </div>
          <DeleteOrgEventButton id={event.id} />
        </div>
      </CardContent>
    </Card>
  );
}
