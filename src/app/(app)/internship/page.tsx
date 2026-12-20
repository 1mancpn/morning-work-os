import { requireActiveUser, ADMIN_ROLES } from "@/lib/auth-guard";
import Link from "next/link";
import { internPrisma } from "@/lib/intern-prisma";
import { differenceInCalendarDays, startOfDay, subDays, format } from "date-fns";
import { th } from "date-fns/locale";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import {
  Users,
  Clock,
  AlertCircle,
  Activity,
  ArrowRight,
  UsersRound,
  RefreshCw,
} from "lucide-react";
import { CohortAssignDropdown } from "@/components/internship-admin/cohort-assign-dropdown";
import { CohortFormDialog } from "@/components/internship-admin/cohort-form-dialog";
import { BootstrapInternshipButton } from "@/components/internship-admin/bootstrap-internship-button";
import { formatThaiDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200",
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200",
  SUSPENDED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: "รออนุมัติ",
  APPROVED: "กำลังฝึก",
  REJECTED: "ปฏิเสธ",
  SUSPENDED: "พัก",
};

const COHORT_COLORS: Record<string, string> = {
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200",
  sky: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200",
  violet: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-200",
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200",
  rose: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-200",
  cyan: "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-200",
};

export default async function InternshipOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; cohort?: string }>;
}) {
  await requireActiveUser(ADMIN_ROLES);
  const sp = await searchParams;
  const view = sp.view === "cohorts" ? "cohorts" : "individuals";
  const cohortFilter = sp.cohort || null;
  const todayStart = startOfDay(new Date());

  const [interns, cohorts] = await Promise.all([
    internPrisma.user.findMany({
      where: { role: "INTERN" },
      include: { internship: { include: { university: true, cohort: true } } },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    }),
    internPrisma.internCohort.findMany({
      where: { active: true },
      include: { _count: { select: { internships: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const internIds = interns.map((i) => i.id);
  const internshipIds = interns.map((u) => u.internship?.id).filter(Boolean) as string[];
  const [hoursAgg, recentLogs, pendingLeavesAgg] = await Promise.all([
    internshipIds.length > 0
      ? internPrisma.logbookEntry.groupBy({
          by: ["internshipId"],
          where: {
            status: { in: ["SUBMITTED", "APPROVED"] },
            internshipId: { in: internshipIds },
          },
          _sum: { hoursWorked: true },
        })
      : Promise.resolve([]),
    internshipIds.length > 0
      ? internPrisma.logbookEntry.groupBy({
          by: ["internshipId"],
          where: {
            date: { gte: subDays(todayStart, 7) },
            internshipId: { in: internshipIds },
          },
          _count: true,
        })
      : Promise.resolve([]),
    internIds.length > 0
      ? internPrisma.leaveRequest.groupBy({
          by: ["userId"],
          where: { userId: { in: internIds }, status: "PENDING" },
          _count: true,
        })
      : Promise.resolve([]),
  ]);

  const hoursByInternship = new Map(
    hoursAgg.map((h) => [h.internshipId, h._sum.hoursWorked ?? 0]),
  );
  const recentLogsByInternship = new Map(
    recentLogs.map((r) => [r.internshipId, r._count as unknown as number]),
  );
  const pendingLeavesByUser = new Map(
    pendingLeavesAgg.map((l) => [l.userId, l._count as unknown as number]),
  );

  // Filter interns by cohort chip
  const filtered = cohortFilter
    ? cohortFilter === "__none__"
      ? interns.filter((u) => u.internship && !u.internship.cohortId)
      : cohortFilter === "__unlinked__"
        ? interns.filter((u) => !u.internship)
        : interns.filter((u) => u.internship?.cohortId === cohortFilter)
    : interns;

  // Summary stats
  const totalActive = interns.filter((u) => u.status === "APPROVED").length;
  const totalPending = interns.filter(
    (u) => u.status === "PENDING" && u.approvalRequestedAt,
  ).length;
  const totalHours = Array.from(hoursByInternship.values()).reduce((a, b) => a + b, 0);
  const unassigned = interns.filter((u) => u.internship && !u.internship.cohortId).length;
  const unlinkedCount = interns.filter((u) => !u.internship).length;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <PageHeader
          emoji="people"
          title="ภาพรวมนักศึกษาฝึกงาน"
          description={`มีทั้งหมด ${interns.length} คน · ${cohorts.length} กลุ่ม`}
        />
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <RefreshCw className="size-3" />
          อัปเดต {format(new Date(), "HH:mm:ss")}
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Users} label="กำลังฝึก" value={totalActive} tone="emerald" />
        <Stat icon={AlertCircle} label="รออนุมัติ" value={totalPending} tone="amber" />
        <Stat
          icon={Clock}
          label="ชั่วโมงสะสมรวม"
          value={`${Math.round(totalHours)} ชม.`}
          tone="sky"
        />
        <Stat icon={UsersRound} label="ยังไม่จัดกลุ่ม" value={unassigned} tone="violet" />
      </div>

      {/* View tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-tint/10 pb-2">
        <div className="flex gap-1">
          <Link href="/internship?view=individuals" scroll={false}>
            <Button
              variant={view === "individuals" ? "default" : "ghost"}
              size="sm"
              className="gap-1.5"
            >
              <Users className="size-4" /> รายบุคคล ({interns.length})
            </Button>
          </Link>
          <Link href="/internship?view=cohorts" scroll={false}>
            <Button
              variant={view === "cohorts" ? "default" : "ghost"}
              size="sm"
              className="gap-1.5"
            >
              <UsersRound className="size-4" /> ตามกลุ่ม ({cohorts.length})
            </Button>
          </Link>
        </div>
        {view === "cohorts" && <CohortFormDialog />}
      </div>

      {/* INDIVIDUAL VIEW */}
      {view === "individuals" && (
        <>
          <div className="flex flex-wrap gap-1.5">
            <Link href="/internship?view=individuals" scroll={false}>
              <Badge
                variant="outline"
                className={
                  !cohortFilter
                    ? "border-tint/30 bg-tint/10 text-foreground"
                    : "border-tint/10 bg-tint/5"
                }
              >
                ทั้งหมด ({interns.length})
              </Badge>
            </Link>
            {cohorts.map((c) => (
              <Link
                key={c.id}
                href={`/internship?view=individuals&cohort=${c.id}`}
                scroll={false}
              >
                <Badge
                  variant="outline"
                  className={
                    cohortFilter === c.id
                      ? "border-tint/30 bg-tint/10 text-foreground"
                      : COHORT_COLORS[c.color ?? "violet"]
                  }
                >
                  {c.name} ({c._count.internships})
                </Badge>
              </Link>
            ))}
            {unassigned > 0 && (
              <Link
                href="/internship?view=individuals&cohort=__none__"
                scroll={false}
              >
                <Badge
                  variant="outline"
                  className={
                    cohortFilter === "__none__"
                      ? "border-tint/30 bg-tint/10 text-foreground"
                      : "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground"
                  }
                >
                  ยังไม่จัดกลุ่ม ({unassigned})
                </Badge>
              </Link>
            )}
            {unlinkedCount > 0 && (
              <Link
                href="/internship?view=individuals&cohort=__unlinked__"
                scroll={false}
              >
                <Badge
                  variant="outline"
                  className={
                    cohortFilter === "__unlinked__"
                      ? "border-tint/30 bg-tint/10 text-foreground"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300"
                  }
                >
                  ⚠ ยังไม่ onboard ({unlinkedCount})
                </Badge>
              </Link>
            )}
          </div>

          {filtered.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filtered.map((u) => {
                const i = u.internship;
                const hours = i ? hoursByInternship.get(i.id) ?? 0 : 0;
                const required = i?.requiredHours ?? 400;
                const pct = Math.min(100, Math.round((hours / required) * 100));
                const daysLeft = i?.endDate
                  ? Math.max(0, differenceInCalendarDays(i.endDate, new Date()))
                  : null;
                const recent = i ? recentLogsByInternship.get(i.id) ?? 0 : 0;
                const pendingLv = pendingLeavesByUser.get(u.id) ?? 0;

                return (
                  <Card
                    key={u.id}
                    className={`group h-full border bg-gradient-to-br via-tint/[0.02] to-transparent transition-all hover:border-tint/20 ${
                      !i
                        ? "border-amber-500/20 from-amber-500/[0.03]"
                        : "border-tint/10 from-tint/[0.04]"
                    }`}
                  >
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-12 shrink-0">
                          {u.image && <AvatarImage src={u.image} />}
                          <AvatarFallback className="bg-muted">
                            {u.name?.[0] ?? "?"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/internship/interns/${u.id}`}
                            className="hover:underline"
                          >
                            <div className="truncate font-semibold">
                              {u.name ?? u.email}
                              {u.nickname && (
                                <span className="ml-1.5 font-normal text-muted-foreground">
                                  ({u.nickname})
                                </span>
                              )}
                            </div>
                          </Link>
                          <div className="truncate text-xs text-muted-foreground">
                            {i?.university?.name ?? "—"}
                            {i?.faculty && ` · ${i.faculty}`}
                          </div>
                        </div>
                        <Badge variant="outline" className={STATUS_STYLE[u.status]}>
                          {STATUS_LABEL[u.status] ?? u.status}
                        </Badge>
                      </div>

                      {/* Cohort badge + assign */}
                      {i && (
                        <div className="flex flex-wrap items-center gap-2">
                          {i.cohort ? (
                            <Badge
                              variant="outline"
                              className={COHORT_COLORS[i.cohort.color ?? "violet"]}
                            >
                              <UsersRound className="mr-1 size-3" /> {i.cohort.name}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-zinc-500/30 bg-zinc-500/10 text-muted-foreground"
                            >
                              ยังไม่จัดกลุ่ม
                            </Badge>
                          )}
                          <CohortAssignDropdown
                            internshipId={i.id}
                            currentCohortId={i.cohortId}
                            cohorts={cohorts.map((c) => ({ id: c.id, name: c.name }))}
                          />
                        </div>
                      )}

                      {i ? (
                        <>
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <MiniStat
                              label="ชั่วโมง"
                              value={`${Math.round(hours)}/${required}`}
                            />
                            <MiniStat
                              label="เหลือ"
                              value={daysLeft !== null ? `${daysLeft} วัน` : "—"}
                            />
                            <MiniStat label="logs/7d" value={recent.toString()} />
                          </div>
                          <Progress value={pct} className="h-1.5" />
                        </>
                      ) : (
                        <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.05] p-3 text-xs">
                          <div className="mb-1 flex items-center gap-1.5 text-amber-700 dark:text-amber-200">
                            <AlertCircle className="size-3.5" /> ยังไม่มี Internship record
                          </div>
                          <div className="text-muted-foreground">
                            สมัคร {formatThaiDate(u.createdAt)}
                            {u.approvedAt && ` · อนุมัติ ${formatThaiDate(u.approvedAt)}`}
                          </div>
                          {u.status === "APPROVED" && (
                            <div className="mt-2">
                              <BootstrapInternshipButton userId={u.id} />
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {pendingLv > 0 && (
                            <Badge
                              variant="outline"
                              className="border-orange-500/30 bg-orange-500/10 text-[10px] text-orange-700 dark:text-orange-200"
                            >
                              {pendingLv} ลา
                            </Badge>
                          )}
                          {recent > 0 && (
                            <Badge
                              variant="outline"
                              className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-200"
                            >
                              <Activity className="mr-1 size-2.5" /> active
                            </Badge>
                          )}
                        </div>
                        <Link
                          href={`/internship/interns/${u.id}`}
                          className="text-xs text-muted-foreground hover:text-foreground"
                        >
                          ดูทั้งหมด →
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* COHORTS VIEW */}
      {view === "cohorts" && (
        <>
          {cohorts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
              <UsersRound className="mx-auto size-10 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">ยังไม่มีกลุ่มฝึกงาน</p>
              <p className="mt-1 text-xs text-muted-foreground">
                กดปุ่ม &ldquo;+ สร้างกลุ่ม&rdquo; ด้านบนเพื่อจัดกลุ่มนักศึกษา
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {cohorts.map((c) => {
                const members = interns.filter((u) => u.internship?.cohortId === c.id);
                const memberHours = members.reduce(
                  (sum, u) =>
                    sum +
                    (u.internship ? hoursByInternship.get(u.internship.id) ?? 0 : 0),
                  0,
                );
                const memberRequired = members.reduce(
                  (sum, u) => sum + (u.internship?.requiredHours ?? 0),
                  0,
                );
                const memberRecent = members.reduce(
                  (sum, u) =>
                    sum +
                    (u.internship ? recentLogsByInternship.get(u.internship.id) ?? 0 : 0),
                  0,
                );
                const pct =
                  memberRequired > 0
                    ? Math.min(100, Math.round((memberHours / memberRequired) * 100))
                    : 0;

                return (
                  <Link
                    key={c.id}
                    href={`/internship?view=individuals&cohort=${c.id}`}
                    scroll={false}
                  >
                    <Card
                      className={`group h-full border bg-gradient-to-br via-tint/[0.02] to-transparent transition-all hover:border-tint/30 ${COHORT_COLORS[
                        c.color ?? "violet"
                      ]
                        .replace("text-", "from-")
                        .replace("/10", "/[0.05]")}`}
                    >
                      <CardContent className="space-y-4 p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <h3 className="text-lg font-bold">{c.name}</h3>
                            {c.description && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {c.description}
                              </p>
                            )}
                            {c.startDate && c.endDate && (
                              <p className="mt-1 text-[11px] text-muted-foreground">
                                {format(c.startDate, "d MMM", { locale: th })} →{" "}
                                {format(c.endDate, "d MMM yy", { locale: th })}
                              </p>
                            )}
                          </div>
                          <Badge
                            variant="outline"
                            className={COHORT_COLORS[c.color ?? "violet"]}
                          >
                            {members.length} คน
                          </Badge>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>ชั่วโมงรวมของกลุ่ม</span>
                            <span className="font-mono">
                              {Math.round(memberHours)} / {memberRequired} ชม.
                            </span>
                          </div>
                          <Progress value={pct} className="h-2" />
                        </div>

                        {members.length > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="flex -space-x-2">
                              {members.slice(0, 6).map((u) => (
                                <Avatar
                                  key={u.id}
                                  className="size-7 border-2 border-border"
                                >
                                  {u.image && <AvatarImage src={u.image} />}
                                  <AvatarFallback className="bg-muted text-[10px]">
                                    {u.name?.[0] ?? "?"}
                                  </AvatarFallback>
                                </Avatar>
                              ))}
                              {members.length > 6 && (
                                <div className="flex size-7 items-center justify-center rounded-full border-2 border-border bg-muted text-[10px] font-mono">
                                  +{members.length - 6}
                                </div>
                              )}
                            </div>
                            <span className="ml-auto text-[11px] text-muted-foreground">
                              {memberRecent} logs / 7 วัน
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-end text-xs text-muted-foreground group-hover:text-muted-foreground">
                          ดูสมาชิก <ArrowRight className="ml-1 inline size-3" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
      <Users className="mx-auto size-10 text-muted-foreground" />
      <p className="mt-3 text-sm text-muted-foreground">ไม่มีนักศึกษาในมุมมองนี้</p>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  tone: "emerald" | "amber" | "sky" | "violet";
}) {
  const tones = {
    emerald: "border-emerald-500/20 bg-emerald-500/[0.05] text-emerald-600 dark:text-emerald-300",
    amber: "border-amber-500/20 bg-amber-500/[0.05] text-amber-600 dark:text-amber-300",
    sky: "border-sky-500/20 bg-sky-500/[0.05] text-sky-600 dark:text-sky-300",
    violet: "border-violet-500/20 bg-violet-500/[0.05] text-violet-600 dark:text-violet-300",
  };
  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="flex items-center gap-3 p-4">
        <div
          className={`flex size-10 items-center justify-center rounded-lg border ${tones[tone]}`}
        >
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
            {label}
          </div>
          <div className="text-xl font-bold tabular-nums">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-tint/5 bg-tint/[0.02] py-1.5">
      <div className="text-sm font-semibold tabular-nums">{value}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}
