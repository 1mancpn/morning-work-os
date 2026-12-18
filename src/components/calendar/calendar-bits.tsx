import Link from "next/link";
import { ExternalLink, Video, MapPin, CalendarDays, Trash2, Pin, Target, Cake, PartyPopper, Medal, Trophy, Plane, Phone, Users, ClipboardList, StickyNote, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import type { GCalEvent, Holiday, Leave, MyTask, MyGoal, PersonalEvent, CrmActivityEvent } from "@/components/calendar/calendar-types";

export const DAY_LABELS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export const PRIORITY_COLOR: Record<string, string> = {
  URGENT: "bg-red-500/20 text-red-700 dark:text-red-100",
  HIGH: "bg-amber-500/20 text-amber-700 dark:text-amber-100",
  MEDIUM: "bg-sky-500/15 text-sky-700 dark:text-sky-100",
  LOW: "bg-zinc-500/15 text-foreground",
};

export const GOAL_COLOR: Record<string, string> = {
  WEEKLY: "bg-violet-500/20 text-violet-700 dark:text-violet-100",
  MONTHLY: "bg-sky-500/20 text-sky-700 dark:text-sky-100",
  QUARTERLY: "bg-amber-500/20 text-amber-700 dark:text-amber-100",
};

export const LEAVE_TYPE_LABEL: Record<string, string> = {
  VACATION: "ลาพักผ่อน",
  SICK: "ลาป่วย",
  PERSONAL: "ลากิจ",
};

/**
 * Google Calendar returns description as HTML. Strip tags for safe plain-text display.
 * Keeps line breaks as "\n" so whitespace-pre-line shows them sensibly.
 */
export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function colorForEvent(event: GCalEvent) {
  const palette = [
    { bg: "bg-sky-500/20", text: "text-sky-700 dark:text-sky-100", dot: "bg-sky-500" },
    { bg: "bg-violet-500/20", text: "text-violet-700 dark:text-violet-100", dot: "bg-violet-500" },
    { bg: "bg-emerald-500/20", text: "text-emerald-700 dark:text-emerald-100", dot: "bg-emerald-500" },
    { bg: "bg-amber-500/20", text: "text-amber-700 dark:text-amber-100", dot: "bg-amber-500" },
    { bg: "bg-pink-500/20", text: "text-pink-700 dark:text-pink-100", dot: "bg-pink-500" },
    { bg: "bg-cyan-500/20", text: "text-cyan-700 dark:text-cyan-100", dot: "bg-cyan-500" },
  ];
  let h = 0;
  for (let i = 0; i < event.id.length; i++) h = (h * 31 + event.id.charCodeAt(i)) | 0;
  return palette[Math.abs(h) % palette.length];
}

export function TaskChip({ task, isDue = true }: { task: MyTask; isDue?: boolean }) {
  const done = task.status === "DONE";
  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-tight",
        PRIORITY_COLOR[task.priority] ?? PRIORITY_COLOR.MEDIUM,
        !isDue && "opacity-55", // วันระหว่างทาง (ยังไม่ถึงกำหนดส่ง) จางลง
        done && "line-through opacity-60",
      )}
      title={isDue ? `ส่ง: ${task.title}` : `กำลังทำ: ${task.title}`}
    >
      {isDue ? <Pin className="size-3 shrink-0" /> : <span className="size-1 shrink-0 rounded-full bg-current" />}
      <span className="truncate">{task.title}</span>
    </div>
  );
}

const CRM_ACT_ICON: Record<string, typeof Phone> = {
  CALL: Phone,
  MEETING: Users,
  TASK: ClipboardList,
  NOTE: StickyNote,
  EMAIL: Mail,
};

// กิจกรรม CRM บนปฏิทินหลัก — ลิงก์ไปดีล/ลูกค้า/หน้า CRM
export function CrmChip({ act }: { act: CrmActivityEvent }) {
  const Icon = CRM_ACT_ICON[act.type] ?? ClipboardList;
  const href = act.dealId ? `/crm/deals/${act.dealId}` : act.customerId ? `/crm/customers/${act.customerId}` : "/crm/activities";
  return (
    <Link
      href={href}
      title={`CRM: ${act.subject}`}
      className={cn(
        "flex items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-tight",
        "bg-teal-500/15 text-teal-700 dark:text-teal-200",
        act.done && "line-through opacity-60",
      )}
    >
      <Icon className="size-3 shrink-0" />
      <span className="truncate">{act.subject}</span>
    </Link>
  );
}

export function GoalChip({ goal }: { goal: MyGoal }) {
  const Icon = goal.scope === "WEEKLY" ? Target : goal.scope === "MONTHLY" ? Medal : Trophy;
  const achieved = goal.status === "ACHIEVED";
  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-tight",
        GOAL_COLOR[goal.scope],
        achieved && "line-through opacity-60",
      )}
      title={`${goal.title} (${goal.progress}%)`}
    >
      <Icon className="size-3 shrink-0" />
      <span className="truncate">ครบกำหนด: {goal.title}</span>
    </div>
  );
}

export function PersonalChip({ personal }: { personal: PersonalEvent }) {
  if (personal.kind === "birthday") {
    return (
      <div className="flex items-center gap-1 rounded bg-pink-500/20 px-1 py-0.5 text-[10px] leading-tight text-pink-700 dark:text-pink-100">
        <Cake className="size-3 shrink-0" />
        <span>วันเกิดคุณ</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1 rounded bg-emerald-500/20 px-1 py-0.5 text-[10px] leading-tight text-emerald-700 dark:text-emerald-100">
      <PartyPopper className="size-3 shrink-0" />
      <span className="truncate">ครบ {personal.years} ปี</span>
    </div>
  );
}

export function HolidayChip({ holiday }: { holiday: Holiday }) {
  return (
    <div
      className="flex items-center gap-1 rounded bg-pink-500/20 px-1 py-0.5 text-[10px] leading-tight text-pink-700 dark:text-pink-100"
      title={holiday.name}
    >
      {holiday.emoji ? <span className="shrink-0 text-xs">{holiday.emoji}</span> : <PartyPopper className="size-3 shrink-0" />}
      <span className="truncate">{holiday.name}</span>
    </div>
  );
}

export function LeaveChip({ leave }: { leave: Leave }) {
  const name = leave.user.name?.split(" ")[0] ?? leave.user.email.split("@")[0];
  return (
    <div
      className="flex items-center gap-1 rounded bg-violet-500/20 px-1 py-0.5 text-[10px] leading-tight text-violet-700 dark:text-violet-100"
      title={`${leave.user.name ?? leave.user.email} · ${LEAVE_TYPE_LABEL[leave.type] ?? leave.type}`}
    >
      {leave.emoji ? <span className="shrink-0 text-xs">{leave.emoji}</span> : <Plane className="size-3 shrink-0" />}
      <span className="truncate">{name} ลา</span>
    </div>
  );
}

export function LeaveDetailRow({ leave, canViewDetails }: { leave: Leave; canViewDetails: boolean }) {
  const sameDay = leave.startDate.slice(0, 10) === leave.endDate.slice(0, 10);
  const dateRange = sameDay
    ? format(new Date(leave.startDate), "d MMM yyyy", { locale: th })
    : `${format(new Date(leave.startDate), "d MMM", { locale: th })} – ${format(new Date(leave.endDate), "d MMM yyyy", { locale: th })}`;
  const typeLabel = LEAVE_TYPE_LABEL[leave.type] ?? leave.type;
  const body = (
    <div className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-3">
      <div className="flex items-center gap-2">
        {leave.emoji ? <span className="text-xl">{leave.emoji}</span> : <Plane className="size-5 text-violet-600 dark:text-violet-300" />}
        <span className="font-medium text-violet-700 dark:text-violet-100">
          {leave.user.name ?? leave.user.email} · {typeLabel}
        </span>
        <Badge variant="outline" className="ml-auto border-violet-500/40 bg-violet-500/20 text-[10px] text-violet-700 dark:text-violet-200">
          ลา
        </Badge>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1"><CalendarDays className="size-3" /> {dateRange}</span>
        {leave.halfDay && <span className="text-violet-600 dark:text-violet-300">ครึ่งวัน</span>}
      </div>
      {canViewDetails && leave.reason && (
        <p className="mt-2 whitespace-pre-wrap rounded bg-tint/[0.03] px-2 py-1.5 text-xs text-muted-foreground">
          เหตุผล: {leave.reason}
        </p>
      )}
      {canViewDetails && (
        <div className="mt-2 text-[10px] text-violet-600 dark:text-violet-300/80">กดเพื่อจัดการในหน้า Approvals →</div>
      )}
    </div>
  );
  if (canViewDetails) {
    return (
      <Link href={`/admin/approvals?tab=leaves`} className="block transition hover:opacity-90">
        {body}
      </Link>
    );
  }
  return body;
}

export function EventChip({ event }: { event: GCalEvent }) {
  const color = colorForEvent(event);
  const start = new Date(event.start);
  return (
    <div
      className={cn("flex items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-tight", color.bg, color.text)}
      title={event.title}
    >
      {!event.allDay && (
        <span className="shrink-0 font-mono text-[9px] opacity-80">{format(start, "HH:mm")}</span>
      )}
      <span className="truncate">{event.title}</span>
    </div>
  );
}

export function EventRow({ event, onDelete }: { event: GCalEvent; onDelete?: () => void }) {
  const start = new Date(event.start);
  const end = new Date(event.end);
  const color = colorForEvent(event);
  const timeRange = event.allDay
    ? "ทั้งวัน"
    : `${format(start, "HH:mm")} - ${format(end, "HH:mm")}`;

  return (
    <div className="group rounded-lg border border-tint/10 bg-tint/[0.02] p-3 transition-colors hover:border-tint/20 hover:bg-tint/[0.04]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={cn("size-2 shrink-0 rounded-full", color.dot)} />
            <span className="truncate font-medium">{event.title}</span>
            {event.allDay && <Badge variant="outline" className="border-tint/10 bg-tint/5 text-[10px]">All day</Badge>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="font-mono">{timeRange}</span>
            {event.location && (
              <span className="flex items-center gap-1">
                <MapPin className="size-3" /> {event.location}
              </span>
            )}
            {event.meetLink && (
              <Link href={event.meetLink} target="_blank" className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline">
                <Video className="size-3" /> Meet
              </Link>
            )}
            {event.attendees && event.attendees.length > 0 && (
              <span className="text-muted-foreground">· {event.attendees.length} คน</span>
            )}
          </div>
          {event.description && (
            <p className="mt-2 whitespace-pre-line break-all text-xs text-muted-foreground">
              {stripHtml(event.description)}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {event.htmlLink && (
            <Link
              href={event.htmlLink}
              target="_blank"
              className="rounded-md p-1.5 text-muted-foreground transition hover:bg-tint/5 hover:text-foreground"
              title="เปิดใน Google Calendar"
            >
              <ExternalLink className="size-4" />
            </Link>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="rounded-md p-1.5 text-muted-foreground transition hover:bg-red-500/10 hover:text-red-600 dark:text-red-300"
              title="ลบ event"
            >
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
