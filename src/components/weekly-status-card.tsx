import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { startOfWeek, endOfWeek, format, getWeek, startOfDay } from "date-fns";
import { th } from "date-fns/locale";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, Target, CheckCircle2, Flame, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { WeeklyStatusDismissButton } from "./weekly-status-dismiss-button";

export async function WeeklyStatusCard({ userId }: { userId: string }) {
  const now = new Date();
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
  const weekStartDate = new Date(weekStart.toISOString().slice(0, 10));
  const day = now.getDay(); // 0=Sun, 1=Mon, ... 5=Fri, 6=Sat
  const showReport = day === 0 || day >= 5; // Fri + weekend
  const todayStart = startOfDay(now);

  const [report, weeklyGoals, checkins, user] = await Promise.all([
    prisma.weeklyReport.findUnique({
      where: { userId_weekStart: { userId, weekStart: weekStartDate } },
    }),
    prisma.goal.findMany({
      where: { userId, scope: "WEEKLY", periodStart: weekStart },
      select: { status: true },
    }),
    prisma.checkIn.findMany({
      where: { userId, type: "MORNING", createdAt: { gte: weekStart, lte: weekEnd } },
      select: { createdAt: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { weeklyStatusDismissedAt: true },
    }),
  ]);

  // Weekly report is MANDATORY from Friday onward — if it's still missing in that
  // window, force the card to show and disable dismissing it.
  const reportRequired = showReport && !report;

  // Reappear logic: always show on Monday + Friday morning (before dismissed today)
  // Else, hide if dismissed
  const dismissedAt = user?.weeklyStatusDismissedAt;
  const isMondayOrFriday = day === 1 || day === 5;
  const dismissedBeforeToday = dismissedAt ? dismissedAt < todayStart : true;
  const shouldShow =
    reportRequired || !dismissedAt || (isMondayOrFriday && dismissedBeforeToday);
  if (!shouldShow) return null;

  const goalsAchieved = weeklyGoals.filter((g) => g.status === "ACHIEVED").length;

  // Attendance: unique weekdays (Mon-Fri) with morning check-in up to today
  const uniqueDays = new Set(
    checkins.map((c) => c.createdAt.toDateString()),
  );
  const workdaysElapsed = Math.min(5, Math.max(0, day === 0 ? 5 : day)); // Sun=5 (end of week), Mon=1, etc
  const attendanceThisWeek = [...uniqueDays].filter((d) => {
    const dt = new Date(d);
    const dd = dt.getDay();
    return dd >= 1 && dd <= 5;
  }).length;

  const weekNumber = getWeek(now);

  const reportTone: "good" | "warn" | "bad" = report ? "good" : reportRequired ? "bad" : "warn";
  const goalsTone: "good" | "warn" | "bad" =
    weeklyGoals.length === 0 ? "bad" : goalsAchieved === weeklyGoals.length ? "good" : "warn";
  const attendanceTone: "good" | "warn" | "bad" =
    workdaysElapsed === 0 ? "neutral" as never
    : attendanceThisWeek >= workdaysElapsed ? "good"
    : attendanceThisWeek >= Math.ceil(workdaysElapsed * 0.6) ? "warn"
    : "bad";

  const allGreen =
    (report || !showReport) && goalsTone === "good" && attendanceTone === "good";

  if (allGreen) {
    return (
      <div className="group relative flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/[0.08] to-transparent px-4 py-2.5 transition-colors hover:border-emerald-500/50">
        <Link href="/me" className="flex min-w-0 flex-1 items-center gap-3">
          <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-300" />
          <div>
            <div className="text-sm font-medium text-emerald-700 dark:text-emerald-100">สัปดาห์นี้ครบทุกอย่าง ✨</div>
            <div className="text-[10px] text-emerald-700 dark:text-emerald-200/60">
              เช็คอิน {attendanceThisWeek}/{workdaysElapsed} วัน · เป้าหมาย {goalsAchieved}/{weeklyGoals.length}
              {report ? " · Weekly Report ส่งแล้ว" : ""}
            </div>
          </div>
        </Link>
        <span className="shrink-0 text-[10px] text-muted-foreground">W{weekNumber}</span>
        <WeeklyStatusDismissButton forced={reportRequired} />
      </div>
    );
  }

  return (
    <Card className="border-tint/10 bg-gradient-to-br from-sky-500/[0.05] via-tint/[0.02] to-transparent">
      <CardContent className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            📌 สถานะสัปดาห์นี้
          </h3>
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-muted-foreground">
              {format(weekStart, "d MMM", { locale: th })} - {format(weekEnd, "d MMM yyyy", { locale: th })} · W{weekNumber}
            </span>
            <WeeklyStatusDismissButton forced={reportRequired} />
          </div>
        </div>

        <div className={cn("grid grid-cols-1 gap-2", showReport ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
          <StatusTile
            href="/checkin"
            icon={Flame}
            label="เช็คอินสัปดาห์นี้"
            value={`${attendanceThisWeek}/${workdaysElapsed} วัน`}
            sub={
              workdaysElapsed === 0
                ? "สัปดาห์เพิ่งเริ่ม"
                : attendanceThisWeek >= workdaysElapsed
                  ? "ครบทุกวัน 🎉"
                  : `ขาด ${workdaysElapsed - attendanceThisWeek} วัน`
            }
            tone={attendanceTone === ("neutral" as never) ? "neutral" : attendanceTone}
          />
          <StatusTile
            href="/dashboard"
            icon={Target}
            label="เป้าหมายสัปดาห์"
            value={weeklyGoals.length === 0 ? "ยังไม่ตั้งเป้า" : `${goalsAchieved}/${weeklyGoals.length} สำเร็จ`}
            sub={weeklyGoals.length === 0 ? "คลิกเพื่อตั้ง" : `${Math.round((goalsAchieved / weeklyGoals.length) * 100)}%`}
            tone={goalsTone}
          />
          {showReport && (
            <StatusTile
              href="/dashboard"
              icon={FileText}
              label="Weekly Report"
              value={report ? report.status : "ยังไม่ส่ง"}
              sub={report ? "ส่งแล้ว ✓" : reportRequired ? "บังคับส่งสัปดาห์นี้" : "ศุกร์ 16:00"}
              tone={reportTone}
            />
          )}
        </div>

        {reportRequired && (
          <div className="mt-3 flex items-start gap-2 rounded-md border border-red-500/30 bg-red-500/[0.06] p-2.5 text-[11px] text-red-700 dark:text-red-200">
            <AlertCircle className="size-3.5 shrink-0" />
            <span>
              <span className="font-semibold">ต้องส่ง Weekly Report ก่อนสิ้นสัปดาห์</span> — เลื่อนลงไปกรอกในการ์ด “รายงานประจำสัปดาห์” ทางขวา (การ์ดนี้ปิดไม่ได้จนกว่าจะส่ง)
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const TONE: Record<string, { border: string; bg: string; text: string; icon: string }> = {
  good: {
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/[0.04]",
    text: "text-emerald-600 dark:text-emerald-300",
    icon: "text-emerald-600 dark:text-emerald-400",
  },
  warn: {
    border: "border-amber-500/30",
    bg: "bg-amber-500/[0.04]",
    text: "text-amber-600 dark:text-amber-300",
    icon: "text-amber-600 dark:text-amber-400",
  },
  bad: {
    border: "border-red-500/30",
    bg: "bg-red-500/[0.04]",
    text: "text-red-600 dark:text-red-300",
    icon: "text-red-600 dark:text-red-400",
  },
  neutral: {
    border: "border-tint/10",
    bg: "bg-tint/[0.02]",
    text: "text-foreground",
    icon: "text-muted-foreground",
  },
  muted: {
    border: "border-tint/5",
    bg: "bg-tint/[0.01]",
    text: "text-muted-foreground",
    icon: "text-muted-foreground",
  },
};

function StatusTile({
  href,
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  value: string;
  sub: string;
  tone: keyof typeof TONE;
}) {
  const t = TONE[tone];
  const StatusIcon = tone === "good" ? CheckCircle2 : tone === "bad" ? AlertCircle : null;
  return (
    <Link
      href={href}
      className={cn(
        "group flex flex-col gap-0.5 rounded-lg border p-3 transition-colors",
        t.border,
        t.bg,
        "hover:bg-tint/[0.05]",
      )}
    >
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
        <Icon className={cn("size-3", t.icon)} />
        {label}
      </div>
      <div className={cn("flex items-center gap-1 text-sm font-semibold", t.text)}>
        {value}
        {StatusIcon && <StatusIcon className="size-3" />}
      </div>
      <div className="text-[10px] text-muted-foreground">{sub}</div>
    </Link>
  );
}
