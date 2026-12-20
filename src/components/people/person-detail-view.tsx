import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { WeeklyGoalsCard } from "@/components/dashboard/weekly-goals-card";
import { KpiSummary, ThroughputTrend } from "@/components/ceo/kpi-summary";
import { GoalsHistory } from "@/components/ceo/goals-history";
import { ActivityTimeline } from "@/components/ceo/activity-timeline";
import { taskHref } from "@/lib/tasks/href";
import { KpiScorecard } from "@/components/ceo/kpi-scorecard";
import { LeaveBalance } from "@/components/ceo/leave-balance";
import { MoodOverview } from "@/components/ceo/mood-overview";
import { KudosCard } from "@/components/kudos/kudos-card";
import { SendKudosDialog } from "@/components/kudos/send-kudos-dialog";
import { QuickNoteDialog } from "@/components/ceo/quick-note-dialog";
import { getKudosForUser } from "@/lib/actions/kudos";
import { ActivityHistory } from "@/components/ceo/activity-history";
import { AttendanceHeatmap } from "@/components/ceo/attendance-heatmap";
import { WeeklyReportList } from "@/components/ceo/weekly-report-list";
import { OneOnOneNotes } from "@/components/ceo/one-on-one-notes";
import { getKudosSentByUser } from "@/lib/actions/kudos";
import { Mail, Phone, IdCard, Calendar, ListTodo, Flame, Plane, Briefcase, Pencil, Sun, Moon, ClipboardList, FileText, AlertTriangle, Building2, Home, MapPin } from "lucide-react";
import { nearestOffice, formatDistance } from "@/lib/checkin/geofence";
import { Panel } from "@/components/common/detail-ui";
import { CheckinHistoryModal } from "@/components/ceo/checkin-history-modal";

const LEAVE_TH: Record<string, string> = { VACATION: "ลาพักผ่อน", SICK: "ลาป่วย", PERSONAL: "ลากิจ" };
import { formatThaiDate, formatTime, cn } from "@/lib/utils";
import { startOfWeek, startOfMonth, subDays, differenceInHours } from "date-fns";
import { getPersonKpi, getGoalsHistory, getTaskTimeline, getKpiScorecard, type KpiWindow } from "@/lib/kpi";
import { auth } from "@/lib/auth";

export async function PersonDetailView({
  userId,
  selfView = false,
  window = "month",
  basePath,
}: {
  userId: string;
  selfView?: boolean;
  window?: KpiWindow;
  basePath: string;
}) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { team: true },
  });
  if (!user) notFound();

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const monthStart = startOfMonth(new Date());

  const session = await auth();
  const isAdmin = !!session?.user && ["CEO", "ADMIN"].includes(session.user.role);

  const [tasks, checkins, weeklyGoals, monthlyGoals, leaves, kpi, weeklyHistory, monthlyHistory, timeline] =
    await Promise.all([
      prisma.task.findMany({
        where: { assigneeId: userId },
        orderBy: [{ status: "asc" }, { priority: "desc" }, { createdAt: "desc" }],
        take: 30,
        include: { project: { select: { id: true, name: true, color: true, slug: true } } },
      }),
      prisma.checkIn.findMany({
        where: { userId, createdAt: { gte: subDays(new Date(), 30) } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.goal.findMany({
        where: { userId, scope: "WEEKLY", periodStart: weekStart },
        orderBy: [{ status: "asc" }, { createdAt: "asc" }],
        include: {
          comments: {
            orderBy: { createdAt: "asc" },
            include: {
              author: { select: { id: true, name: true, image: true } },
            },
          },
        },
      }),
      prisma.goal.findMany({
        where: { userId, scope: "MONTHLY", periodStart: monthStart },
        orderBy: [{ status: "asc" }, { createdAt: "asc" }],
        include: {
          comments: {
            orderBy: { createdAt: "asc" },
            include: {
              author: { select: { id: true, name: true, image: true } },
            },
          },
        },
      }),
      prisma.leaveRequest.findMany({
        where: { userId, status: "APPROVED", endDate: { gte: subDays(new Date(), 90) } },
        orderBy: { startDate: "desc" },
        take: 5,
      }),
      getPersonKpi(userId),
      getGoalsHistory(userId, "WEEKLY", 8),
      getGoalsHistory(userId, "MONTHLY", 6),
      getTaskTimeline(userId, 30),
    ]);

  const { rows: scorecard, summary: scorecardSummary, window: windowScope } = await getKpiScorecard(userId, kpi, window);
  const [kudosReceived, kudosSent, weeklyReports, notesRaw, holidays30, leaves30] = await Promise.all([
    getKudosForUser(userId, 10),
    getKudosSentByUser(userId, 10),
    prisma.weeklyReport.findMany({
      where: { userId },
      orderBy: { weekStart: "desc" },
      take: 8,
    }),
    prisma.oneOnOneNote.findMany({
      where: { targetUserId: userId, ...(selfView ? { isPrivate: false } : {}) },
      orderBy: { date: "desc" },
      take: 20,
    }),
    prisma.companyHoliday.findMany({
      where: {
        OR: [
          { date: { gte: new Date(Date.now() - 30 * 86400000) } },
          { endDate: { gte: new Date(Date.now() - 30 * 86400000) } },
        ],
      },
    }),
    prisma.leaveRequest.findMany({
      where: { userId, status: "APPROVED", endDate: { gte: new Date(Date.now() - 30 * 86400000) } },
    }),
  ]);

  const noteAuthorIds = [...new Set(notesRaw.map((n) => n.authorId))];
  const noteAuthors = await prisma.user.findMany({
    where: { id: { in: noteAuthorIds } },
    select: { id: true, name: true, image: true },
  });
  const authorMap = new Map(noteAuthors.map((a) => [a.id, a]));
  const notes = notesRaw.map((n) => ({ ...n, author: authorMap.get(n.authorId) ?? null }));

  // Serialize checkin data for heatmap
  const checkinHeatmap = Array.from(
    checkins.reduce((map, c) => {
      const key = c.createdAt.toISOString().slice(0, 10);
      const cur = map.get(key) ?? { date: key, morning: false, evening: false };
      if (c.type === "MORNING") cur.morning = true;
      else if (c.type === "EVENING") cur.evening = true;
      map.set(key, cur);
      return map;
    }, new Map<string, { date: string; morning: boolean; evening: boolean }>()).values(),
  );

  const checkinStreak = checkins.filter((c) => c.type === "MORNING" && c.createdAt >= subDays(new Date(), 7)).length;

  // Full check-in history for the "ดูทั้งหมด" modal (all-time, filterable client-side).
  const allCheckinRows = await prisma.checkIn.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, type: true, createdAt: true, plan: true, summary: true, blockers: true, needsHelp: true, mood: true, workLocation: true, lat: true, lng: true },
  });
  const allCheckins = allCheckinRows.map((c) => ({
    id: c.id, type: c.type, createdAt: c.createdAt.toISOString(),
    plan: c.plan, summary: c.summary, blockers: c.blockers, needsHelp: c.needsHelp, mood: c.mood, workLocation: c.workLocation, lat: c.lat, lng: c.lng,
  }));

  const roleColor: Record<string, string> = {
    CEO: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30",
    ADMIN: "bg-purple-500/10 text-purple-300 border-purple-500/30",
    MANAGER: "bg-sky-500/10 text-sky-600 dark:text-sky-300 border-sky-500/30",
    EMPLOYEE: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
  };

  return (
    <div className="space-y-3">
      <Card className="border-tint/10 bg-gradient-to-br from-tint/[0.05] to-transparent">
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex items-center gap-4 sm:block">
              <Avatar className="size-14">
                {user.image && <AvatarImage src={user.image} />}
                <AvatarFallback className="bg-muted text-2xl">{user.name?.[0] ?? "?"}</AvatarFallback>
              </Avatar>
              <div className="flex gap-2 sm:hidden">
                {!selfView && session?.user && (
                  <SendKudosDialog toUserId={userId} toName={user.name} />
                )}
                {!selfView && isAdmin && (
                  <QuickNoteDialog targetUserId={userId} targetName={user.name} />
                )}
                {selfView && (
                  <Link
                    href="/settings"
                    className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2.5 py-1 text-xs text-muted-foreground transition hover:border-tint/20 hover:bg-tint/10"
                  >
                    <Pencil className="size-3" /> แก้ไขโปรไฟล์
                  </Link>
                )}
              </div>
            </div>
            <div className="min-w-0 flex-1 relative">
              <div className="absolute right-0 top-0 hidden items-center gap-2 sm:flex">
                {!selfView && session?.user && (
                  <SendKudosDialog toUserId={userId} toName={user.name} />
                )}
                {!selfView && isAdmin && (
                  <QuickNoteDialog targetUserId={userId} targetName={user.name} />
                )}
                {selfView && (
                  <Link
                    href="/settings"
                    className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2.5 py-1 text-xs text-muted-foreground transition hover:border-tint/20 hover:bg-tint/10"
                  >
                    <Pencil className="size-3" /> แก้ไขโปรไฟล์
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-lg font-semibold leading-snug">
                  {selfView ? "ผลงานของฉัน" : user.name ?? user.email}
                </h1>
                <Badge variant="outline" className={roleColor[user.role]}>{user.role}</Badge>
                <Badge
                  variant="outline"
                  className={
                    user.active
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                      : "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground"
                  }
                >
                  {user.active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {selfView && `${user.name ?? user.email} · `}
                {user.position ?? "—"}
                {user.department ? ` · ${user.department}` : ""}
                {user.team ? ` · ${user.team.name}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Mail className="size-3.5" /> {user.email}</span>
                {user.phone && <span className="flex items-center gap-1"><Phone className="size-3.5" /> {user.phone}</span>}
                {user.employeeId && <span className="flex items-center gap-1"><IdCard className="size-3.5" /> {user.employeeId}</span>}
                {user.startDate && (
                  <span className="flex items-center gap-1">
                    <Calendar className="size-3.5" /> เริ่มงาน {formatThaiDate(user.startDate)}
                  </span>
                )}
                {user.startDate && (
                  <span className="flex items-center gap-1">
                    <Briefcase className="size-3.5 text-sky-600 dark:text-sky-300" /> อายุงาน {kpi.tenureLabel}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Flame className="size-3.5 text-orange-600 dark:text-orange-400" /> Check-in {checkinStreak}/7
                </span>
                <span className="flex items-center gap-1">
                  Attendance {kpi.attendanceRate}%
                  <span className="text-muted-foreground">
                    · เช้า {kpi.attendanceDays}/{kpi.attendanceWorkdays}
                    {" · "}เย็น {kpi.eveningDays}/{kpi.attendanceWorkdays}
                    {" · "}ครบ {kpi.fullDays}
                  </span>
                </span>
                {kpi.moodAvg != null && <span className="flex items-center gap-1">Mood {kpi.moodAvg.toFixed(1)}/5</span>}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <KpiScorecard
        rows={scorecard}
        summary={scorecardSummary}
        canEdit={isAdmin && !selfView}
        editHref={`/admin/kpi-targets/${userId}`}
        currentWindow={window}
        basePath={basePath}
        windowLabel={windowScope.label}
      />

      <KpiSummary kpi={kpi} />

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <ThroughputTrend data={kpi.weeklyTrend} />
          <AttendanceHeatmap
            checkins={checkinHeatmap}
            holidays={holidays30.map((h) => ({ date: h.date, endDate: h.endDate }))}
            leaves={leaves30.map((l) => ({ startDate: l.startDate, endDate: l.endDate }))}
            memberSince={user.approvedAt ?? user.createdAt}
          />
          <ActivityTimeline events={timeline.map((e) => ({ ...e, at: e.at.toISOString() }))} />

          <Card className="border-tint/10 bg-tint/[0.02]">
            <CardContent className="p-0">
              <div className="flex items-center justify-between border-b border-tint/10 px-4 py-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <ListTodo className="size-4" /> งาน ({tasks.length})
                </h3>
                {kpi.overdueCount > 0 && (
                  <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] text-red-600 dark:text-red-300">
                    เกินกำหนด {kpi.overdueCount}
                  </span>
                )}
              </div>
              {tasks.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">ไม่มีงาน</p>
              ) : (
                <TasksGroupedByProject tasks={tasks} />
              )}
            </CardContent>
          </Card>

          <WeeklyReportList reports={weeklyReports} />

          {isAdmin && !selfView && (
            <OneOnOneNotes
              notes={notes.map((n) => ({ ...n, date: n.date.toISOString() }))}
              targetUserId={userId}
              canEdit={isAdmin}
            />
          )}
          {selfView && notes.length > 0 && (
            <OneOnOneNotes
              notes={notes.map((n) => ({ ...n, date: n.date.toISOString() }))}
              targetUserId={userId}
              canEdit={false}
            />
          )}
        </div>

        <div className="space-y-3">
          <WeeklyGoalsCard
            goals={serializeGoalComments(weeklyGoals)}
            scope="WEEKLY"
            viewOnly={!selfView}
            currentUserId={session?.user.id}
            currentUserName={session?.user.name ?? null}
            currentUserImage={session?.user.image ?? null}
            currentUserRole={session?.user.role}
            currentUserEmail={session?.user.email ?? null}
          />
          <WeeklyGoalsCard
            goals={serializeGoalComments(monthlyGoals)}
            scope="MONTHLY"
            viewOnly={!selfView}
            currentUserId={session?.user.id}
            currentUserName={session?.user.name ?? null}
            currentUserImage={session?.user.image ?? null}
            currentUserRole={session?.user.role}
            currentUserEmail={session?.user.email ?? null}
          />
          <MoodOverview
            avg={kpi.moodAvg}
            count={kpi.moodCount}
            trend={kpi.moodTrend}
            distribution={kpi.moodDistribution}
          />
          <LeaveBalance byType={kpi.leaveByType} total={kpi.leaveTotalThisYear} />
          <KudosCard
            received={kudosReceived.map((k) => ({ ...k, createdAt: k.createdAt.toISOString() }))}
            sent={kudosSent.map((k) => ({ ...k, createdAt: k.createdAt.toISOString() }))}
          />
          <GoalsHistory weekly={weeklyHistory} monthly={monthlyHistory} />

          {leaves.length > 0 && (
            <Panel title="ลาล่าสุด">
              <div className="space-y-1.5">
                {leaves.map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded-lg border border-tint/5 bg-tint/[0.02] px-3 py-2 text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground"><Plane className="size-3.5 text-violet-600 dark:text-violet-300" /> {LEAVE_TH[l.type] ?? l.type}</span>
                    <span className="text-muted-foreground">
                      {formatThaiDate(l.startDate)}
                      {l.startDate.toDateString() !== l.endDate.toDateString() && ` – ${formatThaiDate(l.endDate)}`}
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          <Panel title="เช็คอินล่าสุด" action={allCheckins.length > 0 ? <CheckinHistoryModal name={user.name ?? user.email} checkins={allCheckins} /> : undefined}>
            {checkins.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">ไม่มีเช็คอิน</p>
            ) : (
              <div className="space-y-2">
                {checkins.slice(0, 5).map((c) => (
                  <div key={c.id} className="rounded-lg border border-tint/5 bg-tint/[0.02] p-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        {c.type === "MORNING" ? <Sun className="size-3.5 text-amber-600 dark:text-amber-300" /> : <Moon className="size-3.5 text-sky-600 dark:text-sky-300" />}
                        {c.type === "MORNING" ? "เช้า" : "เย็น"}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">{formatThaiDate(c.createdAt)} {formatTime(c.createdAt)}</span>
                    </div>
                    {(() => {
                      if (!c.workLocation) return null;
                      if (c.workLocation === "WFH")
                        return (
                          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-violet-400/30 bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-medium text-violet-700 dark:text-violet-200">
                            <Home className="size-3" /> WFH / ออนไลน์
                          </div>
                        );
                      const near = c.lat != null && c.lng != null ? nearestOffice(c.lat, c.lng) : null;
                      return (
                        <div className={cn("mt-1.5 inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[10px] font-medium", near && !near.within ? "border-amber-400/30 bg-amber-500/10 text-amber-700 dark:text-amber-200" : "border-emerald-400/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200")}>
                          <Building2 className="size-3" /> ออนไซต์
                          {near && (
                            <span className="inline-flex items-center gap-0.5 font-normal opacity-90">
                              <MapPin className="size-2.5" /> {near.office.name} · ห่าง {formatDistance(near.distance)}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                    {c.plan && <div className="mt-1 flex gap-1.5 text-muted-foreground"><ClipboardList className="mt-0.5 size-3 shrink-0 text-muted-foreground" /> {c.plan}</div>}
                    {c.summary && <div className="mt-1 flex gap-1.5 text-muted-foreground"><FileText className="mt-0.5 size-3 shrink-0 text-muted-foreground" /> {c.summary}</div>}
                    {c.blockers && <div className="mt-1 flex gap-1.5 text-amber-600 dark:text-amber-300"><AlertTriangle className="mt-0.5 size-3 shrink-0" /> {c.blockers}</div>}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>

      <ActivityHistory userId={userId} />
    </div>
  );
}

type TaskWithProject = {
  id: string;
  title: string;
  status: string;
  priority: string;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  dueDate: Date | null;
  project?: { id: string; name: string; color: string | null; slug: string } | null;
};

function TasksGroupedByProject({ tasks }: { tasks: TaskWithProject[] }) {
  const groups = new Map<string, { name: string; color: string | null; tasks: TaskWithProject[] }>();
  for (const t of tasks) {
    const key = t.project?.id ?? "__none";
    const name = t.project?.name ?? "ไม่มีโปรเจกต์";
    const color = t.project?.color ?? null;
    if (!groups.has(key)) groups.set(key, { name, color, tasks: [] });
    groups.get(key)!.tasks.push(t);
  }
  const entries = Array.from(groups.entries()).sort(([a], [b]) => (a === "__none" ? 1 : b === "__none" ? -1 : 0));

  return (
    <div>
      {entries.map(([key, g]) => (
        <div key={key}>
          <div className="flex items-center gap-2 border-b border-tint/5 bg-tint/[0.02] px-4 py-1.5">
            {g.color && <span className="size-2 rounded-full" style={{ background: g.color }} />}
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{g.name}</span>
            <span className="text-[10px] text-muted-foreground">· {g.tasks.length}</span>
          </div>
          <div className="divide-y divide-tint/5">
            {g.tasks.map((t) => <TaskRow key={t.id} task={t} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

function TaskRow({
  task,
}: {
  task: TaskWithProject;
}) {
  const isDone = task.status === "DONE";
  const wasOverdue = isDone && task.dueDate && task.completedAt && task.completedAt > task.dueDate;
  const isOverdue = !isDone && task.dueDate && task.dueDate < new Date() && task.status !== "CANCELLED";
  const cycleHours = task.completedAt ? differenceInHours(task.completedAt, task.createdAt) : null;

  const statusTone: Record<string, string> = {
    TODO: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
    IN_PROGRESS: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30",
    BLOCKED: "bg-orange-500/10 text-orange-600 dark:text-orange-300 border-orange-500/30",
    DONE: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30",
    CANCELLED: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
  };

  return (
    <Link href={taskHref(task.id, task.project?.slug)} className="block px-4 py-3 transition hover:bg-tint/[0.02]">
      <div className="flex items-center gap-2">
        <Badge variant="outline" className={cn("shrink-0 text-[10px]", statusTone[task.status])}>
          {task.status}
        </Badge>
        <span className={cn("flex-1 truncate text-sm", isDone ? "text-muted-foreground line-through" : "text-foreground")}>
          {task.title}
        </span>
        <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{task.priority}</span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-1 text-[10px] text-muted-foreground">
        <span>สร้าง {formatThaiDate(task.createdAt)} {formatTime(task.createdAt)}</span>
        {task.startedAt && <span>· เริ่ม {formatThaiDate(task.startedAt)} {formatTime(task.startedAt)}</span>}
        {task.completedAt && (
          <span className={wasOverdue ? "text-red-600 dark:text-red-300" : "text-emerald-600 dark:text-emerald-300"}>
            · เสร็จ {formatThaiDate(task.completedAt)} {formatTime(task.completedAt)}
            {cycleHours != null && ` (${cycleHours < 24 ? `${cycleHours}h` : `${Math.round(cycleHours / 24)}d`})`}
          </span>
        )}
        {task.dueDate && (
          <span className={isOverdue ? "text-red-600 dark:text-red-300" : ""}>
            · Due {formatThaiDate(task.dueDate)}
          </span>
        )}
      </div>
    </Link>
  );
}


function serializeGoalComments<T extends {
  comments: Array<{
    id: string;
    authorId: string;
    body: string;
    createdAt: Date;
    updatedAt: Date;
    author: { id: string; name: string | null; image: string | null } | null;
  }>;
}>(goals: T[]) {
  return goals.map((g) => ({
    ...g,
    comments: g.comments.map((c) => ({
      id: c.id,
      authorId: c.authorId,
      authorName: c.author?.name ?? null,
      authorImage: c.author?.image ?? null,
      body: c.body,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
  }));
}
