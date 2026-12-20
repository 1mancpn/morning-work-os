import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Users,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  FolderKanban,
  ArrowRight,
  Trophy,
  AlertTriangle,
  Megaphone,
  Activity,
  Sparkles,
  Flame,
} from "lucide-react";
import { startOfDay, endOfDay, subDays, format, isToday as isDateToday, startOfWeek } from "date-fns";
import { th } from "date-fns/locale";
import { getProjectsOverview } from "@/lib/projects/projects";
import { ProjectOverviewCard } from "@/components/projects/project-overview-card";
import { PHASE_ORDER, phaseMeta } from "@/lib/projects/phase";
import { DateNavigator } from "@/components/ceo/date-navigator";
import { cn } from "@/lib/utils";

export default async function CeoDashboard({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const sp = await searchParams;
  const parsedDate = sp.date ? new Date(sp.date) : new Date();
  const isToday = isDateToday(parsedDate);
  const selectedDate = isToday ? new Date() : parsedDate;
  const dayStart = startOfDay(selectedDate);
  const dayEnd = endOfDay(selectedDate);

  const now = new Date();
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const sevenDaysBefore = subDays(dayEnd, 7);

  const [
    activeUsers,
    totalTasks,
    doneTasks,
    overdueTasks,
    doneThisWeek,
    checkedInToday,
    activeProjects,
    topUsers,
    missingUsers,
    weeklyReportsSubmitted,
    announcements,
    atRiskCompanyGoals,
    projects,
  ] = await Promise.all([
    prisma.user.count({ where: { active: true, status: "APPROVED" } }),
    prisma.task.count({ where: { createdAt: { lte: dayEnd } } }),
    prisma.task.count({ where: { status: "DONE", completedAt: { lte: dayEnd } } }),
    prisma.task.count({
      where: {
        AND: [
          { dueDate: { lt: dayEnd } },
          { OR: [{ completedAt: null }, { completedAt: { gt: dayEnd } }] },
          { status: { notIn: ["CANCELLED"] } },
        ],
      },
    }),
    prisma.task.count({
      where: { status: "DONE", completedAt: { gte: sevenDaysBefore, lte: dayEnd } },
    }),
    prisma.user.findMany({
      where: {
        active: true,
        status: "APPROVED",
        checkIns: { some: { type: "MORNING", createdAt: { gte: dayStart, lte: dayEnd } } },
      },
      select: { id: true, name: true, image: true },
    }),
    prisma.project.count({ where: { status: "ACTIVE" } }),
    prisma.user.findMany({
      where: { active: true, status: "APPROVED" },
      include: {
        _count: {
          select: {
            tasks: { where: { status: "DONE", completedAt: { gte: sevenDaysBefore, lte: dayEnd }, source: { not: "JIRA" } } },
          },
        },
      },
      take: 20,
    }),
    prisma.user.findMany({
      where: {
        active: true,
        status: "APPROVED",
        checkIns: { none: { type: "MORNING", createdAt: { gte: dayStart, lte: dayEnd } } },
      },
      select: { id: true, name: true, image: true, email: true },
    }),
    prisma.weeklyReport.findMany({
      where: { weekStart: new Date(weekStart.toISOString().slice(0, 10)), status: { in: ["SUBMITTED", "APPROVED"] } },
      select: { userId: true },
    }),
    prisma.announcement.findMany({
      where: {
        publishedAt: { lte: dayEnd },
        OR: [{ expiresAt: null }, { expiresAt: { gte: dayStart } }],
      },
      orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
      take: 3,
    }),
    prisma.companyGoal.count({ where: { status: "AT_RISK" } }),
    getProjectsOverview(),
  ]);

  const attendancePct = activeUsers > 0 ? Math.round((checkedInToday.length / activeUsers) * 100) : 0;
  const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const weeklyReportRate = activeUsers > 0 ? Math.round((weeklyReportsSubmitted.length / activeUsers) * 100) : 0;

  const sortedTop = [...topUsers].sort((a, b) => b._count.tasks - a._count.tasks);
  const podium = sortedTop.slice(0, 3);
  const rest = sortedTop.slice(3, 8);

  const hour = Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Bangkok" }).format(now),
  );
  const greet = hour < 12 ? "อรุณสวัสดิ์" : hour < 17 ? "สวัสดีตอนบ่าย" : "สวัสดีตอนเย็น";
  const firstName = session!.user.name?.split(" ")[0] ?? "CEO";

  const headerDescription = isToday
    ? `${greet}, ${firstName} · ${format(now, "EEEE d MMM yyyy", { locale: th })}`
    : `ย้อนหลังวัน ${format(selectedDate, "EEEE d MMMM yyyy", { locale: th })}`;

  return (
    <div className="space-y-6">
      <PageHeader emoji="chart" title="ภาพรวมองค์กร" description={headerDescription} />

      <DateNavigator currentDate={selectedDate} />

      {!isToday && (
        <div className="flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/[0.06] px-4 py-2 text-xs text-sky-700 dark:text-sky-200">
          <Activity className="size-3.5" />
          กำลังดูข้อมูลย้อนหลัง · {format(selectedDate, "d MMMM yyyy", { locale: th })} · Projects และเป้าบริษัท แสดงสถานะปัจจุบัน
        </div>
      )}

      <div className="relative overflow-hidden rounded-2xl border border-tint/10 bg-gradient-to-br from-amber-500/[0.08] via-orange-500/[0.04] to-transparent p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-[radial-gradient(circle,_oklch(0.8_0.2_60_/_12%),_transparent_70%)]" />
        <div className="relative grid gap-6 md:grid-cols-3">
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
              <Activity className="size-3.5" /> Attendance {isToday ? "วันนี้" : format(selectedDate, "d MMM", { locale: th })}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className={cn(
                "text-5xl font-bold tabular-nums",
                attendancePct >= 80 ? "text-emerald-600 dark:text-emerald-300"
                : attendancePct >= 50 ? "text-amber-600 dark:text-amber-300"
                : "text-red-600 dark:text-red-300",
              )}>{attendancePct}%</span>
              <span className="text-sm text-muted-foreground">{checkedInToday.length}/{activeUsers}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {attendancePct >= 80 ? "🎉 ทีมพร้อมเต็มที่" : attendancePct >= 50 ? "⚠️ เช็คอินไม่ครบ" : "🚨 หลายคนยังไม่เช็คอิน"}
            </p>
          </div>
          <HeroMetric label="งานเสร็จ 7 วัน" value={doneThisWeek} subtitle={`รวม ${doneTasks}/${totalTasks} งาน`} icon={CheckCircle2} tone="emerald" />
          <HeroMetric label="โปรเจกต์ Active" value={activeProjects} subtitle={`${projects.length} กำลังทำ`} icon={FolderKanban} tone="sky" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        <StatTile icon={Users} label="พนักงาน" value={activeUsers} tone="neutral" />
        <StatTile icon={Flame} label="เช็คอินเช้า" value={`${checkedInToday.length}/${activeUsers}`} tone={attendancePct >= 80 ? "good" : attendancePct >= 50 ? "warn" : "bad"} />
        <StatTile icon={Activity} label="Weekly Reports" value={`${weeklyReportsSubmitted.length}/${activeUsers}`} tone={weeklyReportRate >= 60 ? "good" : "warn"} />
        <StatTile icon={AlertCircle} label="เกินกำหนด" value={overdueTasks} tone={overdueTasks > 0 ? "bad" : "good"} />
        <StatTile icon={AlertTriangle} label="เป้าบริษัทเสี่ยง" value={atRiskCompanyGoals} tone={atRiskCompanyGoals > 0 ? "warn" : "good"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="border-tint/10 bg-tint/[0.02]">
            <CardContent className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Trophy className="size-4 text-amber-600 dark:text-amber-300" />
                  Top Performers · 7 วันก่อน {isToday ? "วันนี้" : format(selectedDate, "d MMM", { locale: th })}
                </h2>
                <Link href="/ceo/leaderboard" className="text-xs text-muted-foreground hover:text-foreground">
                  Leaderboard →
                </Link>
              </div>

              {podium.length > 0 && podium[0]._count.tasks > 0 ? (
                <>
                  <div className="mb-5 grid grid-cols-3 gap-3">
                    {podium.map((u, i) => {
                      const place = i + 1;
                      const medal = place === 1 ? "🥇" : place === 2 ? "🥈" : "🥉";
                      const glow =
                        place === 1 ? "border-amber-500/40 bg-gradient-to-b from-amber-500/[0.15] to-transparent"
                        : place === 2 ? "border-zinc-400/40 bg-gradient-to-b from-zinc-400/[0.10] to-transparent"
                        : "border-orange-500/30 bg-gradient-to-b from-orange-500/[0.10] to-transparent";
                      return (
                        <Link
                          key={u.id}
                          href={`/ceo/people/${u.id}`}
                          className={cn(
                            "group flex flex-col items-center rounded-xl border p-3 text-center transition",
                            glow,
                            place === 1 && "sm:-mt-3",
                          )}
                        >
                          <span className="text-2xl">{medal}</span>
                          <Avatar className={cn("mt-1", place === 1 ? "size-14" : "size-10")}>
                            {u.image && <AvatarImage src={u.image} />}
                            <AvatarFallback className="bg-muted text-sm">{u.name?.[0] ?? "?"}</AvatarFallback>
                          </Avatar>
                          <div className="mt-2 w-full truncate text-xs font-medium">{u.name?.split(" ")[0] ?? u.email}</div>
                          <div className="font-mono text-lg font-bold tabular-nums text-amber-600 dark:text-amber-300">{u._count.tasks}</div>
                          <div className="text-[9px] uppercase tracking-wider text-muted-foreground">งานเสร็จ</div>
                        </Link>
                      );
                    })}
                  </div>

                  {rest.length > 0 && (
                    <div className="space-y-2 border-t border-tint/5 pt-3">
                      {rest.map((u, i) => (
                        <Link
                          key={u.id}
                          href={`/ceo/people/${u.id}`}
                          className="group flex items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-tint/[0.02]"
                        >
                          <span className="w-6 text-center text-xs text-muted-foreground">{i + 4}</span>
                          <Avatar className="size-7">
                            {u.image && <AvatarImage src={u.image} />}
                            <AvatarFallback className="bg-muted text-xs">{u.name?.[0] ?? "?"}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1 truncate text-sm">{u.name ?? u.email}</div>
                          <div className="font-mono text-sm tabular-nums text-muted-foreground">{u._count.tasks}</div>
                          <ArrowRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">ยังไม่มีงานเสร็จในช่วงนี้</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className={cn(
            "border",
            missingUsers.length > 0 || overdueTasks > 0
              ? "border-amber-500/30 bg-gradient-to-br from-amber-500/[0.06] via-tint/[0.02] to-transparent"
              : "border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.06] via-tint/[0.02] to-transparent",
          )}>
            <CardContent className="p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                {missingUsers.length > 0 || overdueTasks > 0 ? (
                  <><AlertTriangle className="size-4 text-amber-600 dark:text-amber-300" /> สิ่งที่ต้องดู</>
                ) : (
                  <><Sparkles className="size-4 text-emerald-600 dark:text-emerald-300" /> ทุกอย่างเรียบร้อย</>
                )}
              </h2>

              {missingUsers.length === 0 && overdueTasks === 0 && atRiskCompanyGoals === 0 ? (
                <p className="py-2 text-xs text-muted-foreground">🎉 {isToday ? "ทีมเช็คอินครบ · ไม่มีงานเกินกำหนด" : "วันนั้นเช็คอินครบ · ไม่มีงานเกินกำหนด"}</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {missingUsers.length > 0 && (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-muted-foreground">{isToday ? "ยังไม่เช็คอินเช้า" : "ไม่ได้เช็คอินเช้าวันนั้น"}</span>
                        <span className="rounded bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] text-red-600 dark:text-red-300">{missingUsers.length}</span>
                      </div>
                      <div className="flex -space-x-2">
                        {missingUsers.slice(0, 8).map((u) => (
                          <Avatar key={u.id} className="size-6 border-2 border-border" title={u.name ?? u.email}>
                            {u.image && <AvatarImage src={u.image} />}
                            <AvatarFallback className="bg-muted text-[9px]">{u.name?.[0] ?? "?"}</AvatarFallback>
                          </Avatar>
                        ))}
                        {missingUsers.length > 8 && (
                          <div className="flex size-6 items-center justify-center rounded-full border-2 border-border bg-tint/10 text-[10px] text-muted-foreground">
                            +{missingUsers.length - 8}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {overdueTasks > 0 && (
                    <Link href="/ceo/tasks" className="flex items-center justify-between rounded border border-red-500/20 bg-red-500/[0.05] px-3 py-2 hover:bg-red-500/[0.08]">
                      <span className="text-red-700 dark:text-red-200">งานเกินกำหนด{!isToday && " (ณ วันนั้น)"}</span>
                      <span className="font-mono font-semibold text-red-600 dark:text-red-300">{overdueTasks}</span>
                    </Link>
                  )}
                  {atRiskCompanyGoals > 0 && (
                    <Link href="/admin/company" className="flex items-center justify-between rounded border border-amber-500/20 bg-amber-500/[0.05] px-3 py-2 hover:bg-amber-500/[0.08]">
                      <span className="text-amber-700 dark:text-amber-200">เป้าบริษัทเสี่ยง</span>
                      <span className="font-mono font-semibold text-amber-600 dark:text-amber-300">{atRiskCompanyGoals}</span>
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-tint/10 bg-tint/[0.02]">
            <CardContent className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Megaphone className="size-4 text-sky-600 dark:text-sky-300" /> ประกาศ {!isToday && "(ณ วันนั้น)"}
                </h2>
                <Link href="/admin/company" className="text-xs text-muted-foreground hover:text-foreground">
                  จัดการ →
                </Link>
              </div>
              {announcements.length === 0 ? (
                <p className="py-2 text-center text-xs text-muted-foreground">ยังไม่มีประกาศ</p>
              ) : (
                <div className="space-y-1.5">
                  {announcements.map((a) => (
                    <Link
                      key={a.id}
                      href="/company"
                      className="block rounded border border-tint/5 bg-tint/[0.02] px-3 py-2 text-xs transition hover:bg-tint/[0.04]"
                    >
                      <div className="flex items-center gap-1.5">
                        {a.pinned && <span className="text-amber-600 dark:text-amber-300">📌</span>}
                        <span className="truncate font-medium">{a.title}</span>
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-muted-foreground">{a.body}</div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-tint/10 bg-tint/[0.02]">
            <CardContent className="p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <TrendingUp className="size-4" /> ภาพรวมงาน {!isToday && <span className="text-[10px] text-muted-foreground">(ถึงวันนั้น)</span>}
              </h2>
              <div className="space-y-3 text-sm">
                <Row label="งานทั้งหมด" value={totalTasks} />
                <Row label="เสร็จแล้ว" value={doneTasks} tone="success" />
                <Row label="เกินกำหนด" value={overdueTasks} tone={overdueTasks > 0 ? "danger" : "neutral"} />
                <div className="pt-2">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">อัตราความสำเร็จ</span>
                    <span className="font-mono font-semibold tabular-nums">{completionRate}%</span>
                  </div>
                  <Progress value={completionRate} className="h-1.5" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {projects.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <FolderKanban className="size-5 text-muted-foreground" /> โปรเจกต์ที่กำลังทำ
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>{projects.length} active</span>
                {PHASE_ORDER.map((key) => {
                  const m = phaseMeta(key);
                  const n = projects.filter((p) => (p.phase ?? "DEV") === key).length;
                  if (n === 0) return null;
                  return (
                    <span key={key} className="inline-flex items-center gap-1.5">
                      <m.Icon className="size-3" /> {m.label} <span className="font-semibold tabular-nums text-foreground">{n}</span>
                    </span>
                  );
                })}
              </div>
            </div>
            <Link href="/admin/projects" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              จัดการ <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.slice(0, 6).map((p) => <ProjectOverviewCard key={p.id} {...p} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function HeroMetric({
  label,
  value,
  subtitle,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number | string;
  subtitle?: string;
  icon: React.ElementType;
  tone: "emerald" | "sky" | "amber";
}) {
  const toneMap: Record<string, string> = {
    emerald: "text-emerald-600 dark:text-emerald-300",
    sky: "text-sky-600 dark:text-sky-300",
    amber: "text-amber-600 dark:text-amber-300",
  };
  return (
    <div>
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className={cn("text-4xl font-bold tabular-nums", toneMap[tone])}>{value}</span>
      </div>
      {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  tone: "good" | "warn" | "bad" | "neutral";
}) {
  const toneMap: Record<string, { bg: string; ring: string; text: string; icon: string }> = {
    good: { bg: "bg-emerald-500/[0.04]", ring: "border-emerald-500/20", text: "text-emerald-600 dark:text-emerald-300", icon: "text-emerald-600 dark:text-emerald-400" },
    warn: { bg: "bg-amber-500/[0.04]", ring: "border-amber-500/20", text: "text-amber-600 dark:text-amber-300", icon: "text-amber-600 dark:text-amber-400" },
    bad: { bg: "bg-red-500/[0.04]", ring: "border-red-500/20", text: "text-red-600 dark:text-red-300", icon: "text-red-600 dark:text-red-400" },
    neutral: { bg: "bg-tint/[0.02]", ring: "border-tint/10", text: "text-foreground", icon: "text-muted-foreground" },
  };
  const t = toneMap[tone];
  return (
    <div className={cn("rounded-xl border p-4", t.ring, t.bg)}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        <Icon className={cn("size-3", t.icon)} />
        {label}
      </div>
      <div className={cn("mt-1.5 text-2xl font-semibold tabular-nums", t.text)}>{value}</div>
    </div>
  );
}

function Row({ label, value, tone = "neutral" }: { label: string; value: number; tone?: "neutral" | "success" | "danger" }) {
  const toneClass = { neutral: "text-muted-foreground", success: "text-emerald-600 dark:text-emerald-400", danger: "text-red-600 dark:text-red-400" }[tone];
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Badge variant="outline" className={`border-tint/10 bg-tint/5 ${toneClass}`}>
        {value}
      </Badge>
    </div>
  );
}
