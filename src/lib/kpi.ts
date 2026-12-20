import { prisma } from "@/lib/prisma";
import { subDays, subWeeks, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subMonths, differenceInHours, differenceInDays, differenceInYears, differenceInMonths, format, startOfYear } from "date-fns";

export type PersonKpi = {
  totalTasks: number;
  doneTasks: number;
  completionRate: number;
  onTimeRate: number | null;
  avgCycleHours: number | null;
  avgActiveHours: number | null;
  throughput7d: number;
  throughput30d: number;
  overdueCount: number;
  weeklyTrend: { week: string; done: number; created: number }[];
  goalsAchievementRate: number | null;
  attendanceRate: number;
  attendanceDays: number;
  attendanceWorkdays: number;
  eveningRate: number;
  eveningDays: number;
  fullDayRate: number;
  fullDays: number;
  tenureMonths: number;
  tenureLabel: string;
  leaveByType: { type: string; days: number }[];
  leaveTotalThisYear: number;
  moodAvg: number | null;
  moodCount: number;
  moodTrend: { date: string; mood: number | null }[];
  moodDistribution: { level: number; count: number }[];
};

export async function getPersonKpi(userId: string): Promise<PersonKpi> {
  const now = new Date();
  const since30 = subDays(now, 30);
  const since90 = subDays(now, 90);
  const yearStart = startOfYear(now);

  const [tasks, recentDone, goals, user, checkins30, leavesYear] = await Promise.all([
    prisma.task.findMany({
      where: { assigneeId: userId, createdAt: { gte: since90 } },
      select: { status: true, createdAt: true, startedAt: true, completedAt: true, dueDate: true },
    }),
    prisma.task.findMany({
      where: { assigneeId: userId, status: "DONE", completedAt: { gte: since30 } },
      select: { completedAt: true },
    }),
    prisma.goal.findMany({
      where: { userId, periodEnd: { lt: now }, createdAt: { gte: subMonths(now, 6) } },
      select: { status: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { startDate: true, approvedAt: true, createdAt: true },
    }),
    prisma.checkIn.findMany({
      where: { userId, createdAt: { gte: since30 } },
      select: { createdAt: true, mood: true, type: true },
    }),
    prisma.leaveRequest.findMany({
      where: { userId, status: "APPROVED", startDate: { gte: yearStart } },
      select: { type: true, startDate: true, endDate: true, halfDay: true },
    }),
  ]);

  const [holidays30, leaves30] = await Promise.all([
    prisma.companyHoliday.findMany({
      where: {
        OR: [
          { date: { gte: since30, lte: now } },
          { endDate: { gte: since30, lte: now } },
        ],
      },
      select: { date: true, endDate: true },
    }),
    prisma.leaveRequest.findMany({
      where: {
        userId,
        status: "APPROVED",
        startDate: { lte: now },
        endDate: { gte: since30 },
      },
      select: { startDate: true, endDate: true },
    }),
  ]);

  const doneTasks = tasks.filter((t) => t.status === "DONE").length;
  const totalTasks = tasks.length;
  const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  // On-time rate — done tasks with dueDate
  const withDue = tasks.filter((t) => t.status === "DONE" && t.dueDate && t.completedAt);
  const onTime = withDue.filter((t) => t.completedAt! <= t.dueDate!).length;
  const onTimeRate = withDue.length > 0 ? Math.round((onTime / withDue.length) * 100) : null;

  // Cycle time (created → done) in hours
  const withCycle = tasks.filter((t) => t.status === "DONE" && t.completedAt);
  const cycleHours = withCycle.map((t) => differenceInHours(t.completedAt!, t.createdAt));
  const avgCycleHours =
    cycleHours.length > 0 ? Math.round(cycleHours.reduce((a, b) => a + b, 0) / cycleHours.length) : null;

  // Active time (started → done) in hours
  const withActive = tasks.filter((t) => t.status === "DONE" && t.startedAt && t.completedAt);
  const activeHours = withActive.map((t) => differenceInHours(t.completedAt!, t.startedAt!));
  const avgActiveHours =
    activeHours.length > 0 ? Math.round(activeHours.reduce((a, b) => a + b, 0) / activeHours.length) : null;

  const throughput7d = recentDone.filter((t) => t.completedAt! >= subDays(new Date(), 7)).length;
  const throughput30d = recentDone.length;

  const overdueCount = tasks.filter(
    (t) => t.status !== "DONE" && t.status !== "CANCELLED" && t.dueDate && t.dueDate < new Date(),
  ).length;

  // Weekly trend (last 8 weeks)
  const weeklyTrend: { week: string; done: number; created: number }[] = [];
  for (let i = 7; i >= 0; i--) {
    const wStart = startOfWeek(subWeeks(new Date(), i), { weekStartsOn: 1 });
    const wEnd = endOfWeek(wStart, { weekStartsOn: 1 });
    const created = tasks.filter((t) => t.createdAt >= wStart && t.createdAt <= wEnd).length;
    const done = tasks.filter((t) => t.completedAt && t.completedAt >= wStart && t.completedAt <= wEnd).length;
    weeklyTrend.push({ week: format(wStart, "d MMM"), done, created });
  }

  const goalsDone = goals.filter((g) => g.status === "ACHIEVED").length;
  const goalsAchievementRate = goals.length > 0 ? Math.round((goalsDone / goals.length) * 100) : null;

  // Attendance: morning check-ins in last 30d excluding weekends, holidays, leaves
  // Clip the window start to when the user got access to the system — we can't count
  // days before they joined as "missed" attendance.
  const memberSince = user?.approvedAt ?? user?.createdAt ?? since30;
  const attendanceStart = memberSince > since30 ? memberSince : since30;
  const nonWorkDates30 = new Set<string>();
  for (const h of holidays30) addDatesInRange(nonWorkDates30, h.date, h.endDate ?? h.date);
  for (const l of leaves30) addDatesInRange(nonWorkDates30, l.startDate, l.endDate);
  const morningDays30 = new Set(checkins30.filter((c) => c.type === "MORNING").map((c) => c.createdAt.toDateString()));
  const eveningDays30 = new Set(checkins30.filter((c) => c.type === "EVENING").map((c) => c.createdAt.toDateString()));
  const fullDays30 = [...morningDays30].filter((d) => eveningDays30.has(d)).length;
  const workdays = countEffectiveWorkdays(attendanceStart, now, nonWorkDates30);
  const attendanceRate = workdays > 0 ? Math.round((morningDays30.size / workdays) * 100) : 0;
  const eveningRate = workdays > 0 ? Math.round((eveningDays30.size / workdays) * 100) : 0;
  const fullDayRate = workdays > 0 ? Math.round((fullDays30 / workdays) * 100) : 0;

  // Tenure
  const tenureMonths = user?.startDate ? differenceInMonths(now, user.startDate) : 0;
  const tenureLabel = user?.startDate ? formatTenure(user.startDate, now) : "—";

  // Leave this year
  const leaveByTypeMap = new Map<string, number>();
  let leaveTotalThisYear = 0;
  for (const l of leavesYear) {
    const days = l.halfDay ? 0.5 : Math.max(1, differenceInDays(l.endDate, l.startDate) + 1);
    leaveByTypeMap.set(l.type, (leaveByTypeMap.get(l.type) ?? 0) + days);
    leaveTotalThisYear += days;
  }
  const leaveByType = Array.from(leaveByTypeMap.entries()).map(([type, days]) => ({ type, days }));

  // Mood analytics (30 days)
  const moodCheckins = checkins30.filter((c) => c.mood);
  const moodAvg =
    moodCheckins.length > 0
      ? Math.round((moodCheckins.reduce((s, c) => s + (c.mood ?? 0), 0) / moodCheckins.length) * 10) / 10
      : null;
  const moodCount = moodCheckins.length;

  // Trend: one point per day (average if multiple)
  const moodByDay = new Map<string, number[]>();
  for (const c of moodCheckins) {
    const key = c.createdAt.toISOString().slice(0, 10);
    if (!moodByDay.has(key)) moodByDay.set(key, []);
    moodByDay.get(key)!.push(c.mood!);
  }
  const moodTrend: { date: string; mood: number | null }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = subDays(now, i);
    const key = d.toISOString().slice(0, 10);
    const vals = moodByDay.get(key);
    const avg = vals ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    moodTrend.push({ date: format(d, "d MMM"), mood: avg != null ? Math.round(avg * 10) / 10 : null });
  }

  // Distribution 1..5
  const moodDistribution = [1, 2, 3, 4, 5].map((level) => ({
    level,
    count: moodCheckins.filter((c) => c.mood === level).length,
  }));

  return {
    totalTasks,
    doneTasks,
    completionRate,
    onTimeRate,
    avgCycleHours,
    avgActiveHours,
    throughput7d,
    throughput30d,
    overdueCount,
    weeklyTrend,
    goalsAchievementRate,
    attendanceRate,
    attendanceDays: morningDays30.size,
    attendanceWorkdays: workdays,
    eveningRate,
    eveningDays: eveningDays30.size,
    fullDayRate,
    fullDays: fullDays30,
    tenureMonths,
    tenureLabel,
    leaveByType,
    leaveTotalThisYear,
    moodAvg,
    moodCount,
    moodTrend,
    moodDistribution,
  };
}


function formatTenure(start: Date, now: Date) {
  const years = differenceInYears(now, start);
  const months = differenceInMonths(now, start) % 12;
  if (years === 0 && months === 0) {
    const days = differenceInDays(now, start);
    return `${days} วัน`;
  }
  if (years === 0) return `${months} เดือน`;
  if (months === 0) return `${years} ปี`;
  return `${years} ปี ${months} เดือน`;
}

export type KpiTargetValues = {
  onTimeRate: number;
  cycleHours: number;
  throughputWeekly: number;
  goalsHitRate: number;
  checkinStreak: number;
  attendanceRate: number;
};

export async function getKpiTargets(userId: string): Promise<KpiTargetValues> {
  const [userTarget, globalTarget] = await Promise.all([
    prisma.kpiTarget.findUnique({ where: { userId } }),
    prisma.kpiTarget.findFirst({ where: { userId: null } }),
  ]);
  const t = userTarget ?? globalTarget;
  return {
    onTimeRate: t?.onTimeRate ?? 80,
    cycleHours: t?.cycleHours ?? 48,
    throughputWeekly: t?.throughputWeekly ?? 5,
    goalsHitRate: t?.goalsHitRate ?? 70,
    checkinStreak: t?.checkinStreak ?? 5,
    attendanceRate: t?.attendanceRate ?? 85,
  };
}

export type KpiScoreRow = {
  key: string;
  label: string;
  target: string;
  actual: string;
  status: "good" | "warn" | "bad" | "na";
  delta?: number | null;
  progressPct: number;
  probability: number | null;
  recommendation: string | null;
};

export type KpiSummaryMeta = {
  overallProbability: number;
  atRiskCount: number;
  passingCount: number;
  topRisk: string | null;
};

export type KpiWindow = "week" | "month" | "90d";

export type WindowScope = {
  key: KpiWindow;
  label: string;
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  daysElapsed: number;
  daysRemaining: number;
  throughputMultiplier: number;
};

function resolveWindow(win: KpiWindow): WindowScope {
  const now = new Date();
  if (win === "week") {
    const start = startOfWeek(now, { weekStartsOn: 1 });
    const end = endOfWeek(now, { weekStartsOn: 1 });
    const prevStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
    const prevEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
    return {
      key: "week",
      label: "สัปดาห์นี้",
      start,
      end,
      prevStart,
      prevEnd,
      daysElapsed: Math.max(1, differenceInDays(now, start) + 1),
      daysRemaining: Math.max(0, differenceInDays(end, now)),
      throughputMultiplier: 1,
    };
  }
  if (win === "month") {
    const start = startOfMonth(now);
    const end = endOfMonth(now);
    const prevStart = startOfMonth(subMonths(now, 1));
    const prevEnd = endOfMonth(subMonths(now, 1));
    return {
      key: "month",
      label: "เดือนนี้",
      start,
      end,
      prevStart,
      prevEnd,
      daysElapsed: Math.max(1, differenceInDays(now, start) + 1),
      daysRemaining: Math.max(0, differenceInDays(end, now)),
      throughputMultiplier: 4.33,
    };
  }
  // 90d rolling
  const start = subDays(now, 90);
  const end = now;
  const prevStart = subDays(now, 180);
  const prevEnd = subDays(now, 90);
  return {
    key: "90d",
    label: "90 วัน",
    start,
    end,
    prevStart,
    prevEnd,
    daysElapsed: 90,
    daysRemaining: 0,
    throughputMultiplier: 13,
  };
}

async function getWindowMetrics(
  userId: string,
  scope: WindowScope,
  memberSince?: Date | null,
) {
  // Clip the window start to when the user got access. If the whole window is
  // before they joined, every denominator would be undefined — return empty.
  const effectiveStart =
    memberSince && memberSince > scope.start ? memberSince : scope.start;
  if (effectiveStart > scope.end) {
    return {
      onTimeRate: null,
      avgCycleHours: null,
      throughput: 0,
      goalsHitRate: null,
      goalsTotal: 0,
      goalsAchieved: 0,
      periodEnded: scope.end < new Date(),
      attendanceRate: 0,
      attendanceDays: 0,
      attendanceWorkdays: 0,
      eveningRate: 0,
      eveningDays: 0,
      fullDayRate: 0,
      fullDays: 0,
    };
  }

  const [tasksDone, goals, checkins, leaves, holidays] = await Promise.all([
    prisma.task.findMany({
      where: { assigneeId: userId, status: "DONE", completedAt: { gte: effectiveStart, lte: scope.end } },
      select: { createdAt: true, completedAt: true, dueDate: true, startedAt: true },
    }),
    prisma.goal.findMany({
      where: { userId, periodStart: { gte: effectiveStart }, periodEnd: { lte: scope.end } },
      select: { status: true },
    }),
    prisma.checkIn.findMany({
      where: { userId, createdAt: { gte: effectiveStart, lte: scope.end } },
      select: { createdAt: true, type: true },
    }),
    prisma.leaveRequest.findMany({
      where: {
        userId,
        status: "APPROVED",
        startDate: { lte: scope.end },
        endDate: { gte: effectiveStart },
      },
      select: { startDate: true, endDate: true, halfDay: true },
    }),
    prisma.companyHoliday.findMany({
      where: {
        OR: [
          { date: { gte: effectiveStart, lte: scope.end } },
          { endDate: { gte: effectiveStart, lte: scope.end } },
        ],
      },
      select: { date: true, endDate: true },
    }),
  ]);

  // On-time
  const withDue = tasksDone.filter((t) => t.dueDate && t.completedAt);
  const onTime = withDue.filter((t) => t.completedAt! <= t.dueDate!).length;
  const onTimeRate = withDue.length > 0 ? Math.round((onTime / withDue.length) * 100) : null;

  // Cycle
  const cycleHours = tasksDone.map((t) => differenceInHours(t.completedAt!, t.createdAt));
  const avgCycleHours = cycleHours.length > 0 ? Math.round(cycleHours.reduce((a, b) => a + b, 0) / cycleHours.length) : null;

  // Throughput (count DONE in window)
  const throughput = tasksDone.length;

  // Goals
  const achieved = goals.filter((g) => g.status === "ACHIEVED").length;
  const periodEnded = scope.end < new Date();
  const total = goals.length;
  const goalsHitRate = total > 0 ? Math.round((achieved / total) * 100) : null;

  // Build set of "non-work" dates (holidays + leave days)
  const cutoff = new Date() < scope.end ? new Date() : scope.end;
  const nonWorkDates = new Set<string>();
  for (const h of holidays) {
    addDatesInRange(nonWorkDates, h.date, h.endDate ?? h.date);
  }
  for (const l of leaves) {
    addDatesInRange(nonWorkDates, l.startDate, l.endDate);
  }

  const workdays = countEffectiveWorkdays(effectiveStart, cutoff, nonWorkDates);
  const morningDays = new Set(
    checkins.filter((c) => c.type === "MORNING").map((c) => c.createdAt.toDateString()),
  );
  const eveningDays = new Set(
    checkins.filter((c) => c.type === "EVENING").map((c) => c.createdAt.toDateString()),
  );
  const uniqueMorning = morningDays.size;
  const uniqueEvening = eveningDays.size;
  const fullDays = [...morningDays].filter((d) => eveningDays.has(d)).length;

  const effectiveWorkdays = Math.max(1, workdays);
  const attendanceRate = Math.round((uniqueMorning / effectiveWorkdays) * 100);
  const eveningRate = Math.round((uniqueEvening / effectiveWorkdays) * 100);
  const fullDayRate = Math.round((fullDays / effectiveWorkdays) * 100);

  return {
    onTimeRate,
    avgCycleHours,
    throughput,
    goalsHitRate,
    goalsTotal: total,
    goalsAchieved: achieved,
    periodEnded,
    attendanceRate,
    attendanceDays: uniqueMorning,
    attendanceWorkdays: effectiveWorkdays,
    eveningRate,
    eveningDays: uniqueEvening,
    fullDayRate,
    fullDays,
  };
}

function addDatesInRange(set: Set<string>, start: Date, end: Date) {
  const d = new Date(start);
  const last = new Date(end);
  while (d <= last) {
    set.add(d.toDateString());
    d.setDate(d.getDate() + 1);
  }
}

function countEffectiveWorkdays(from: Date, to: Date, nonWorkDates: Set<string>) {
  let count = 0;
  const d = new Date(from);
  while (d <= to) {
    const day = d.getDay();
    if (day !== 0 && day !== 6 && !nonWorkDates.has(d.toDateString())) count++;
    d.setDate(d.getDate() + 1);
  }
  return count;
}

export async function getKpiScorecard(
  userId: string,
  kpi: PersonKpi,
  windowKey: KpiWindow = "month",
): Promise<{ rows: KpiScoreRow[]; summary: KpiSummaryMeta; window: WindowScope }> {
  const [t, user] = await Promise.all([
    getKpiTargets(userId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { approvedAt: true, createdAt: true },
    }),
  ]);
  const memberSince = user?.approvedAt ?? user?.createdAt ?? null;
  const scope = resolveWindow(windowKey);
  const prevScope: WindowScope = {
    ...scope,
    start: scope.prevStart,
    end: scope.prevEnd,
    daysElapsed: 0,
    daysRemaining: 0,
  };

  const [m, prevM] = await Promise.all([
    getWindowMetrics(userId, scope, memberSince),
    getWindowMetrics(userId, prevScope, memberSince),
  ]);

  void kpi;

  const throughputTarget = Math.round(t.throughputWeekly * scope.throughputMultiplier);
  const throughputLabel =
    scope.key === "week" ? "สัปดาห์" : scope.key === "month" ? "เดือน" : "90 วัน";

  const rows: KpiScoreRow[] = [];
  const now = new Date();
  const windowFrac = scope.daysElapsed / (scope.daysElapsed + Math.max(1, scope.daysRemaining));
  const windowOngoing = scope.daysRemaining > 0;

  // 1. On-time rate
  {
    const actual = m.onTimeRate;
    const status: KpiScoreRow["status"] =
      actual == null ? "na"
      : actual >= t.onTimeRate ? "good"
      : actual >= t.onTimeRate * 0.75 ? "warn"
      : "bad";
    const progressPct = actual == null ? 0 : Math.min(100, Math.round((actual / t.onTimeRate) * 100));
    const gap = actual == null ? null : Math.max(0, t.onTimeRate - actual);
    const probability =
      actual == null ? null
      : status === "good" ? 92
      : status === "warn" ? Math.round(55 + (actual - t.onTimeRate * 0.75) / (t.onTimeRate * 0.25) * 25)
      : Math.max(8, Math.round((actual / t.onTimeRate) * 40));
    rows.push({
      key: "onTime",
      label: "On-time",
      target: `≥ ${t.onTimeRate}%`,
      actual: actual != null ? `${actual}%` : "—",
      status,
      delta: prevM.onTimeRate != null && actual != null ? actual - prevM.onTimeRate : null,
      progressPct,
      probability,
      recommendation:
        actual == null ? "ยังไม่มีข้อมูล — เริ่มตั้ง due date ให้งาน"
        : status === "good" ? null
        : `ต้องเพิ่มอัตราตรงเวลาอีก ${gap}% — ตั้ง due date ที่ realistic`,
    });
  }

  // 2. Cycle time
  {
    const actual = m.avgCycleHours;
    const status: KpiScoreRow["status"] =
      actual == null ? "na"
      : actual <= t.cycleHours ? "good"
      : actual <= t.cycleHours * 1.5 ? "warn"
      : "bad";
    const progressPct =
      actual == null ? 0 : actual <= t.cycleHours ? 100 : Math.max(0, Math.round((t.cycleHours / actual) * 100));
    const gapH = actual == null ? null : Math.max(0, actual - t.cycleHours);
    const probability =
      actual == null ? null
      : status === "good" ? 92
      : status === "warn" ? 55
      : Math.max(10, Math.round((t.cycleHours / actual) * 50));
    rows.push({
      key: "cycle",
      label: "Cycle time",
      target: `≤ ${t.cycleHours}h`,
      actual: actual != null ? `${actual}h` : "—",
      status,
      delta: prevM.avgCycleHours != null && actual != null ? prevM.avgCycleHours - actual : null,
      progressPct,
      probability,
      recommendation:
        actual == null ? "ยังไม่มีงานเสร็จในช่วงที่วัด"
        : status === "good" ? null
        : `ลด cycle ลงอีก ${gapH}h — แตก task ใหญ่เป็น subtask`,
    });
  }

  // 3. Throughput (scaled to window)
  {
    const actual = m.throughput;
    const target = throughputTarget;
    const status: KpiScoreRow["status"] =
      actual >= target ? "good"
      : actual >= target * 0.5 ? "warn"
      : "bad";
    const progressPct = target > 0 ? Math.min(200, Math.round((actual / target) * 100)) : 0;
    const needed = Math.max(0, target - actual);
    const pace = actual / Math.max(1, scope.daysElapsed);
    const projected = windowOngoing ? actual + pace * scope.daysRemaining : actual;
    const probability =
      status === "good" ? 95
      : !windowOngoing && actual < target ? 5
      : Math.min(95, Math.max(10, Math.round((projected / Math.max(1, target)) * 85)));
    rows.push({
      key: "throughput",
      label: `Throughput (${throughputLabel})`,
      target: `≥ ${target}/${throughputLabel}`,
      actual: `${actual}/${throughputLabel}`,
      status,
      delta: actual - prevM.throughput,
      progressPct: Math.min(100, progressPct),
      probability,
      recommendation:
        status === "good" ? null
        : needed > 0 && scope.daysRemaining > 0
          ? `ต้องปิดอีก ${needed} งาน ใน ${scope.daysRemaining} วัน (pace ปัจจุบัน ~${pace.toFixed(1)}/วัน)`
          : needed > 0 ? `ยังไม่ถึงเป้า ${needed} งาน` : null,
    });
  }

  // 4. Goals hit
  {
    const actual = m.goalsHitRate;
    const status: KpiScoreRow["status"] =
      actual == null ? "na"
      : actual >= t.goalsHitRate ? "good"
      : actual >= t.goalsHitRate * 0.7 ? "warn"
      : "bad";
    const progressPct = actual == null ? 0 : Math.min(100, Math.round((actual / t.goalsHitRate) * 100));
    const gap = actual == null ? null : Math.max(0, t.goalsHitRate - actual);
    const probability =
      actual == null ? null
      : status === "good" ? 90
      : status === "warn" ? 45
      : 15;
    rows.push({
      key: "goals",
      label: "Goals hit",
      target: `≥ ${t.goalsHitRate}%`,
      actual: actual != null ? `${actual}% (${m.goalsAchieved}/${m.goalsTotal})` : "—",
      status,
      delta: prevM.goalsHitRate != null && actual != null ? actual - prevM.goalsHitRate : null,
      progressPct,
      probability,
      recommendation:
        actual == null ? "ตั้งเป้าหมายสำหรับช่วงนี้ก่อน"
        : status === "good" ? null
        : `ต้องสำเร็จเป้าหมายอีก ${gap}% — ตั้งเป้าที่ SMART + ติดตามประจำ`,
    });
  }

  // 5. Attendance
  {
    const actual = m.attendanceRate;
    const status: KpiScoreRow["status"] =
      actual >= t.attendanceRate ? "good"
      : actual >= t.attendanceRate * 0.8 ? "warn"
      : "bad";
    const progressPct = Math.min(100, Math.round((actual / t.attendanceRate) * 100));
    const neededDays = Math.ceil((t.attendanceRate / 100) * m.attendanceWorkdays);
    const deficit = Math.max(0, neededDays - m.attendanceDays);
    const probability =
      status === "good" ? 95
      : deficit === 0 ? 85
      : Math.max(15, Math.round(100 - deficit * 15));
    rows.push({
      key: "attendance",
      label: "Attendance",
      target: `≥ ${t.attendanceRate}%`,
      actual: `${actual}% (${m.attendanceDays}/${m.attendanceWorkdays})`,
      status,
      delta: actual - prevM.attendanceRate,
      progressPct,
      probability,
      recommendation:
        status === "good" ? null
        : deficit > 0
          ? `ต้องเช็คอินเช้าอีก ${deficit} วัน`
          : "รักษาอัตราปัจจุบันให้ต่อเนื่อง",
    });
  }

  // Summary
  const withProb = rows.filter((r) => r.probability != null);
  const overallProbability =
    withProb.length > 0
      ? Math.round(withProb.reduce((s, r) => s + (r.probability ?? 0), 0) / withProb.length)
      : 0;
  const atRiskCount = rows.filter((r) => r.status === "warn" || r.status === "bad").length;
  const passingCount = rows.filter((r) => r.status === "good").length;
  const atRiskSorted = rows.filter((r) => r.status === "bad" || r.status === "warn")
    .sort((a, b) => (a.probability ?? 0) - (b.probability ?? 0));
  const topRisk = atRiskSorted[0]?.label ?? null;

  void windowFrac;
  void now;

  return {
    rows,
    summary: { overallProbability, atRiskCount, passingCount, topRisk },
    window: scope,
  };
}


export async function getGoalsHistory(userId: string, scope: "WEEKLY" | "MONTHLY", periods = 8) {
  const rangeStart =
    scope === "WEEKLY" ? subWeeks(new Date(), periods) : subMonths(new Date(), periods);

  const goals = await prisma.goal.findMany({
    where: { userId, scope, periodStart: { gte: rangeStart } },
    orderBy: [{ periodStart: "desc" }, { createdAt: "asc" }],
  });

  // Group by period
  const groups = new Map<string, typeof goals>();
  for (const g of goals) {
    const key = g.periodStart.toISOString();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(g);
  }

  return Array.from(groups.entries()).map(([key, items]) => {
    const now = new Date();
    const periodStart = new Date(key);
    const periodEnd = items[0].periodEnd;
    const periodEnded = periodEnd < now;
    // Reclassify: ACTIVE goals in ended periods are effectively MISSED
    const displayItems = items.map((g) =>
      periodEnded && g.status === "ACTIVE" ? { ...g, status: "MISSED" as const } : g,
    );
    const achieved = displayItems.filter((g) => g.status === "ACHIEVED").length;
    const avgProgress = Math.round(displayItems.reduce((s, g) => s + g.progress, 0) / displayItems.length);
    const label =
      scope === "WEEKLY"
        ? `${format(periodStart, "d MMM")} – ${format(periodEnd, "d MMM")}`
        : format(periodStart, "MMMM yyyy");
    return {
      periodStart,
      periodEnd,
      label,
      isCurrent: periodEnd >= now && periodStart <= now,
      total: displayItems.length,
      achieved,
      achievementRate: displayItems.length > 0 ? Math.round((achieved / displayItems.length) * 100) : 0,
      avgProgress,
      goals: displayItems,
    };
  });
}

export async function getTaskTimeline(userId: string, days = 30) {
  const since = subDays(new Date(), days);

  // Events from audit log for status changes
  const logs = await prisma.auditLog.findMany({
    where: {
      userId,
      action: { startsWith: "task.status." },
      createdAt: { gte: since },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  // Plus created events — get tasks created in window
  const created = await prisma.task.findMany({
    where: { assigneeId: userId, createdAt: { gte: since } },
    select: { id: true, title: true, createdAt: true, creatorId: true, project: { select: { slug: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  // Resolve project slugs for tasks referenced by status-change logs (entityId = task id)
  const logTaskIds = [...new Set(logs.map((l) => l.entityId).filter((x): x is string => !!x))];
  const slugByTaskId = new Map<string, string>();
  if (logTaskIds.length > 0) {
    const logTasks = await prisma.task.findMany({
      where: { id: { in: logTaskIds } },
      select: { id: true, project: { select: { slug: true } } },
    });
    for (const t of logTasks) if (t.project?.slug) slugByTaskId.set(t.id, t.project.slug);
  }

  type Event = {
    id: string;
    taskId: string | null;
    projectSlug: string | null;
    title: string | null;
    kind: "created" | "started" | "done" | "blocked" | "cancelled" | "todo";
    at: Date;
  };

  const events: Event[] = [];
  for (const c of created) {
    events.push({ id: `c-${c.id}`, taskId: c.id, projectSlug: c.project?.slug ?? null, title: c.title, kind: "created", at: c.createdAt });
  }
  for (const l of logs) {
    const action = l.action.replace("task.status.", "");
    const meta = l.metadata as { title?: string; to?: string } | null;
    const kind: Event["kind"] =
      action === "in_progress" ? "started"
      : action === "done" ? "done"
      : action === "blocked" ? "blocked"
      : action === "cancelled" ? "cancelled"
      : action === "todo" ? "todo"
      : "created";
    events.push({
      id: `s-${l.id}`,
      taskId: l.entityId,
      projectSlug: l.entityId ? slugByTaskId.get(l.entityId) ?? null : null,
      title: meta?.title ?? null,
      kind,
      at: l.createdAt,
    });
  }

  events.sort((a, b) => b.at.getTime() - a.at.getTime());
  return events;
}
