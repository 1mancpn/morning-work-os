import { auth } from "@/lib/auth";
import { getMyStats, getTodayTasks, myTasksWhere } from "@/lib/tasks/tasks";
import { TaskCard, EmptyTasks } from "@/components/tasks/task-card";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { DailyBriefing } from "@/components/dashboard/daily-briefing";
import { SmartFocus } from "@/components/dashboard/smart-focus";
import { WeeklyStatusCard } from "@/components/dashboard/weekly-status-card";
import { AnnouncementsBanner } from "@/components/layout/announcements-banner";
import { WelcomeTour } from "@/components/layout/welcome-tour";
import { GuideBanner } from "@/components/layout/guide-banner";
import { WeeklyGoalsCard } from "@/components/dashboard/weekly-goals-card";
import { getMyWeeklyGoals, getMyMonthlyGoals } from "@/lib/actions/goals";
import { TodayCalendar } from "@/components/dashboard/today-calendar";
import { DashboardNotifications } from "@/components/dashboard/dashboard-notifications";
import { ProgressRing } from "@/components/common/progress-ring";
import { Emoji } from "@/components/common/emoji";
import { WeeklyReportForm } from "@/components/weekly-report/weekly-report-form";
import { WeeklyReportHistoryModal } from "@/components/weekly-report/weekly-report-history-modal";
import { ListTodo, Zap, AlertCircle, CheckCircle2, ArrowRight, Flame, Calendar, Sunrise } from "lucide-react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { startOfDay, startOfWeek, subDays, subWeeks } from "date-fns";

export default async function DashboardPage() {
  // During a Server Action's revalidatePath("/dashboard") re-render, the database-session
  // lookup in auth() can transiently resolve to null. Retry once so the page still renders
  // fully; only bail (instead of crashing on session!.user) if it's genuinely absent — the
  // real GET is always gated by the (app) layout, so this never blanks normal navigation.
  let session = await auth();
  if (!session?.user?.id) session = await auth();
  if (!session?.user?.id) return null;
  const userId = session.user.id;
  const canManage = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);

  const weekStartDate = new Date(
    startOfWeek(new Date(), { weekStartsOn: 1 }).toISOString().slice(0, 10),
  );

  const [
    stats,
    todayTasks,
    morningCheckin,
    doneToday,
    weekStreak,
    weeklyGoals,
    monthlyGoals,
    me,
    currentWeeklyReport,
    weeklyReportHistory,
  ] = await Promise.all([
    getMyStats(userId),
    getTodayTasks(userId),
    prisma.checkIn.findFirst({
      where: { userId, type: "MORNING", createdAt: { gte: startOfDay(new Date()) } },
    }),
    prisma.task.count({
      where: { ...myTasksWhere(userId), status: "DONE", completedAt: { gte: startOfDay(new Date()) } },
    }),
    prisma.checkIn.count({
      where: { userId, type: "MORNING", createdAt: { gte: subDays(new Date(), 7) } },
    }),
    getMyWeeklyGoals(userId),
    getMyMonthlyGoals(userId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { hasSeenTour: true, position: true, jiraHost: true },
    }),
    prisma.weeklyReport.findUnique({
      where: { userId_weekStart: { userId, weekStart: weekStartDate } },
    }),
    prisma.weeklyReport.findMany({
      where: { userId, weekStart: { gte: subWeeks(weekStartDate, 8), lt: weekStartDate } },
      orderBy: { weekStart: "desc" },
    }),
  ]);

  const inProgressTask = todayTasks.find((t) => t.status === "IN_PROGRESS") ?? null;
  const overdueTask = todayTasks.find((t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "DONE") ?? null;
  const topPriorityTask = todayTasks.find((t) => t.status !== "DONE") ?? null;
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Bangkok",
    }).format(new Date()),
  );

  const greet =
    hour < 12 ? { text: "อรุณสวัสดิ์", vibe: "พร้อมเริ่มวันใหม่หรือยัง?" }
    : hour < 17 ? { text: "สวัสดีตอนบ่าย", vibe: "พักหน่อย แล้วไปต่อ!" }
    : { text: "สวัสดีตอนเย็น", vibe: "สรุปวันนี้แล้วพักผ่อน" };

  const firstName = session.user.name?.split(" ")[0] ?? "คุณ";
  const canDelegate = true; // anyone can assign tasks to any active member

  const todayDoneCount = todayTasks.filter((t) => t.status === "DONE").length;
  const todayTotalCount = todayTasks.length;
  const todayProgress = todayTotalCount > 0 ? Math.round((todayDoneCount / todayTotalCount) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Header — greeting + today's progress */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-1 pt-1">
        <div className="flex min-w-0 items-center gap-3">
          <Emoji name="wave" size={40} className="shrink-0 origin-[70%_80%] animate-[wave_2.2s_ease-in-out_infinite] drop-shadow-[0_2px_10px_rgba(251,191,36,0.25)]" />
          <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{greet.vibe}</p>
          <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
            {greet.text}, {firstName}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Flame className="size-3 text-orange-600 dark:text-orange-400" /> เช็คอิน {weekStreak}/7 วัน</span>
            <span className="text-muted-foreground/50">·</span>
            <span className="inline-flex items-center gap-1"><CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" /> วันนี้เสร็จ {doneToday}</span>
          </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <ProgressRing
            value={todayProgress}
            size={92}
            label="วันนี้"
            sublabel={todayTotalCount > 0 ? `${todayDoneCount}/${todayTotalCount} งาน` : "ไม่มีงาน"}
          />
          <CreateTaskDialog canDelegate={canDelegate} currentUserId={session.user.id} />
        </div>
      </header>

      <WelcomeTour shouldShow={!me?.hasSeenTour} />

      <GuideBanner userId={userId} />

      <AnnouncementsBanner userId={userId} />

      <WeeklyStatusCard userId={userId} />

      {/* Check-in nudge (sticky alert, only if missing) */}
      {!morningCheckin && hour < 14 && (
        <Link href="/checkin" className="group block">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/[0.08] to-transparent px-4 py-2.5 transition-colors hover:border-amber-500/50">
            <div className="flex items-center gap-3">
              <Sunrise className="size-5 text-amber-600 dark:text-amber-300" />
              <div>
                <div className="text-sm font-medium text-amber-700 dark:text-amber-100">ยังไม่ได้เช็คอินเช้านี้</div>
                <div className="text-xs text-amber-700 dark:text-amber-200/60">ใช้เวลา 30 วินาที แบ่งปันแผนให้ทีม</div>
              </div>
            </div>
            <ArrowRight className="size-4 text-amber-700 dark:text-amber-200 transition-transform group-hover:translate-x-0.5" />
          </div>
        </Link>
      )}

      {/* Stats bar (compact, single row) */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-tint/10 bg-tint/[0.02] p-1 sm:grid-cols-4">
        <StatPill icon={ListTodo} label="ทั้งหมด" value={stats.total} />
        <StatPill icon={Zap} label="ทำอยู่" value={stats.inProgress} tone="text-amber-600 dark:text-amber-300" />
        <StatPill icon={AlertCircle} label="ค้าง" value={stats.overdue} tone={stats.overdue > 0 ? "text-red-600 dark:text-red-300" : "text-muted-foreground"} />
        <StatPill icon={CheckCircle2} label="เสร็จ" value={stats.done} tone="text-emerald-600 dark:text-emerald-300" />
      </div>

      {/* Main grid — Left: focus + tasks · Right: calendar + goals + AI */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left column (spans 2) */}
        <div className="space-y-4 lg:col-span-2">
          <SmartFocus
            tasks={todayTasks}
            inProgress={inProgressTask}
            overdue={overdueTask}
            topPriority={topPriorityTask}
            doneToday={doneToday}
            totalToday={todayTotalCount}
          />

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Calendar className="size-4 text-muted-foreground" />
                งานวันนี้
                {todayTasks.length > 0 && (
                  <span className="rounded-full bg-tint/10 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {todayTasks.length}
                  </span>
                )}
              </h2>
              <Link href="/tasks" className="text-xs text-muted-foreground hover:text-foreground">
                ทั้งหมด →
              </Link>
            </div>
            {todayTasks.length === 0 ? (
              <EmptyTasks label="ไม่มีงานสำหรับวันนี้ — ทำตามสบายได้เลย" />
            ) : (
              <div className="space-y-1.5">
                {todayTasks.slice(0, 6).map((t) => <TaskCard key={t.id} task={t} canEdit={canManage || t.assigneeId === userId} canDelete={canManage} />)}
                {todayTasks.length > 6 && (
                  <Link
                    href="/tasks"
                    className="block rounded-lg border border-dashed border-tint/10 bg-tint/[0.02] py-3 text-center text-xs text-muted-foreground transition-colors hover:border-tint/20 hover:text-foreground"
                  >
                    + อีก {todayTasks.length - 6} งาน
                  </Link>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <DashboardNotifications userId={userId} />
          <TodayCalendar />
          <WeeklyGoalsCard
            goals={weeklyGoals}
            scope="WEEKLY"
            currentUserId={userId}
            currentUserName={session.user.name ?? null}
            currentUserImage={session.user.image ?? null}
            currentUserRole={session.user.role}
            currentUserEmail={session.user.email ?? null}
          />
          <div>
            <WeeklyReportForm initial={currentWeeklyReport} />
            <div className="mt-2 text-right">
              <WeeklyReportHistoryModal reports={weeklyReportHistory} />
            </div>
          </div>
          <WeeklyGoalsCard
            goals={monthlyGoals}
            scope="MONTHLY"
            currentUserId={userId}
            currentUserName={session.user.name ?? null}
            currentUserImage={session.user.image ?? null}
            currentUserRole={session.user.role}
            currentUserEmail={session.user.email ?? null}
          />
          <DailyBriefing />
        </div>
      </div>
    </div>
  );
}

function StatPill({
  icon: Icon,
  label,
  value,
  tone = "text-foreground",
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 transition-colors hover:bg-tint/[0.04]">
      <div className="flex min-w-0 items-center gap-2">
        <Icon className={`size-3.5 shrink-0 ${tone}`} />
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <span className={`text-lg font-semibold tabular-nums ${tone}`}>{value}</span>
    </div>
  );
}
