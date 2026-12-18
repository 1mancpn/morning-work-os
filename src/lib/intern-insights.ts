import { differenceInCalendarDays, eachDayOfInterval, isWeekend } from "date-fns";
import { isBackdatedEntry } from "@/lib/mood";

type LogEntry = {
  date: Date;
  createdAt: Date;
  hoursWorked: number;
  mood: number | null;
  status: string;
  blockers: string | null;
};

export type InternInsights = {
  // Pace
  workdaysSoFar: number;
  expectedHoursToDate: number;
  hoursDone: number;
  hoursPace: number; // ratio (1.0 = on track)
  // Logging
  totalLogs: number;
  approvedLogs: number;
  submittedLogs: number;
  draftLogs: number;
  rejectedLogs: number;
  approvalRate: number; // 0-1
  loggingRate: number; // logs / workdays
  backdatedRate: number; // 0-1
  avgBackdateDays: number;
  // Mood
  avgMood: number | null;
  // Quality signals
  blockerRate: number; // entries with blockers / total
  // Verdict
  healthScore: number; // 0-100
  verdict: "EXCELLENT" | "ON_TRACK" | "AT_RISK" | "CONCERNING" | "INSUFFICIENT_DATA";
  strengths: string[];
  concerns: string[];
};

export function computeInsights(input: {
  startDate: Date | null;
  endDate: Date | null;
  requiredHours: number;
  entries: LogEntry[];
  today?: Date;
}): InternInsights {
  const today = input.today ?? new Date();
  const start = input.startDate;
  const end = input.endDate;

  // Workdays so far
  let workdaysSoFar = 0;
  let totalWorkdays = 0;
  if (start && end) {
    const allDays = eachDayOfInterval({ start, end });
    totalWorkdays = allDays.filter((d) => !isWeekend(d)).length;
    const elapsedEnd = today < end ? today : end;
    if (today >= start) {
      const elapsed = eachDayOfInterval({ start, end: elapsedEnd });
      workdaysSoFar = elapsed.filter((d) => !isWeekend(d)).length;
    }
  }

  const hoursPerWorkday = totalWorkdays > 0 ? input.requiredHours / totalWorkdays : 8;
  const expectedHoursToDate = workdaysSoFar * hoursPerWorkday;

  const approvedLogs = input.entries.filter((e) => e.status === "APPROVED").length;
  const submittedLogs = input.entries.filter((e) => e.status === "SUBMITTED").length;
  const draftLogs = input.entries.filter((e) => e.status === "DRAFT").length;
  const rejectedLogs = input.entries.filter((e) => e.status === "REJECTED").length;
  const totalLogs = input.entries.length;

  const countingHours = input.entries
    .filter((e) => e.status === "SUBMITTED" || e.status === "APPROVED")
    .reduce((s, e) => s + e.hoursWorked, 0);

  const hoursPace = expectedHoursToDate > 0 ? countingHours / expectedHoursToDate : 1;

  const reviewedTotal = approvedLogs + rejectedLogs;
  const approvalRate = reviewedTotal > 0 ? approvedLogs / reviewedTotal : 1;
  const loggingRate = workdaysSoFar > 0 ? totalLogs / workdaysSoFar : 0;

  const backdated = input.entries.filter((e) => isBackdatedEntry(e.date, e.createdAt));
  const backdatedRate = totalLogs > 0 ? backdated.length / totalLogs : 0;
  const avgBackdateDays =
    backdated.length > 0
      ? backdated.reduce((s, e) => {
          const diff = Math.round(
            (new Date(e.createdAt.toISOString().slice(0, 10)).getTime() -
              new Date(e.date.toISOString().slice(0, 10)).getTime()) /
              86400000,
          );
          return s + diff;
        }, 0) / backdated.length
      : 0;

  const moodEntries = input.entries.filter((e) => e.mood !== null);
  const avgMood =
    moodEntries.length > 0
      ? moodEntries.reduce((s, e) => s + (e.mood ?? 0), 0) / moodEntries.length
      : null;

  const withBlockers = input.entries.filter((e) => e.blockers && e.blockers.trim().length > 5);
  const blockerRate = totalLogs > 0 ? withBlockers.length / totalLogs : 0;

  // Health score (0-100)
  const score = computeHealthScore({
    hoursPace,
    loggingRate,
    approvalRate,
    backdatedRate,
    avgMood,
    rejectedLogs,
    totalLogs,
  });

  let verdict: InternInsights["verdict"];
  if (totalLogs < 3 && workdaysSoFar < 5) verdict = "INSUFFICIENT_DATA";
  else if (score >= 85) verdict = "EXCELLENT";
  else if (score >= 70) verdict = "ON_TRACK";
  else if (score >= 50) verdict = "AT_RISK";
  else verdict = "CONCERNING";

  const strengths: string[] = [];
  const concerns: string[] = [];

  if (hoursPace >= 1.0) strengths.push(`ชั่วโมงนำเป้าหมาย (${(hoursPace * 100).toFixed(0)}%)`);
  else if (hoursPace < 0.7 && workdaysSoFar > 5)
    concerns.push(`ชั่วโมงตามไม่ทันเป้า (${(hoursPace * 100).toFixed(0)}% ของที่ควรจะเป็น)`);

  if (loggingRate >= 0.9) strengths.push("เขียน logbook สม่ำเสมอ");
  else if (loggingRate < 0.5 && workdaysSoFar > 5) concerns.push("เขียน logbook ขาดบ่อย");

  if (approvalRate === 1 && reviewedTotal >= 3) strengths.push("คุณภาพ logbook ดี — ผ่าน review ทุกครั้ง");
  else if (approvalRate < 0.7 && reviewedTotal >= 3)
    concerns.push(`Logbook ถูกขอแก้บ่อย (${rejectedLogs}/${reviewedTotal} ครั้ง)`);

  if (backdatedRate < 0.2 && totalLogs >= 5) strengths.push("ส่งงานตรงเวลา");
  else if (backdatedRate >= 0.5 && totalLogs >= 5)
    concerns.push(`บันทึกย้อนหลังบ่อย (${(backdatedRate * 100).toFixed(0)}% เฉลี่ย ${avgBackdateDays.toFixed(1)} วัน)`);

  if (avgMood !== null) {
    if (avgMood >= 4) strengths.push(`Mood เฉลี่ยดี (${avgMood.toFixed(1)}/5)`);
    else if (avgMood < 2.5)
      concerns.push(`Mood เฉลี่ยต่ำ (${avgMood.toFixed(1)}/5) — อาจมี burnout`);
  }

  if (blockerRate >= 0.6 && totalLogs >= 5)
    concerns.push(`รายงานปัญหาบ่อย (${(blockerRate * 100).toFixed(0)}% ของ entries)`);

  return {
    workdaysSoFar,
    expectedHoursToDate,
    hoursDone: countingHours,
    hoursPace,
    totalLogs,
    approvedLogs,
    submittedLogs,
    draftLogs,
    rejectedLogs,
    approvalRate,
    loggingRate,
    backdatedRate,
    avgBackdateDays,
    avgMood,
    blockerRate,
    healthScore: score,
    verdict,
    strengths,
    concerns,
  };
}

function computeHealthScore(m: {
  hoursPace: number;
  loggingRate: number;
  approvalRate: number;
  backdatedRate: number;
  avgMood: number | null;
  rejectedLogs: number;
  totalLogs: number;
}): number {
  // Weighted score
  const paceScore = Math.min(100, m.hoursPace * 100); // 100% = on track
  const logScore = Math.min(100, m.loggingRate * 100);
  const qualityScore = m.approvalRate * 100;
  const punctualityScore = (1 - m.backdatedRate) * 100;
  const moodScore = m.avgMood ? ((m.avgMood - 1) / 4) * 100 : 70;

  const weights = {
    pace: 0.25,
    log: 0.2,
    quality: 0.2,
    punctuality: 0.15,
    mood: 0.2,
  };

  return Math.round(
    paceScore * weights.pace +
      logScore * weights.log +
      qualityScore * weights.quality +
      punctualityScore * weights.punctuality +
      moodScore * weights.mood,
  );
}

export const VERDICT_META: Record<
  InternInsights["verdict"],
  { label: string; tone: string; color: string }
> = {
  EXCELLENT: {
    label: "ดีเยี่ยม · มีโอกาสผ่านสูงมาก",
    tone: "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-100",
    color: "bg-emerald-500",
  },
  ON_TRACK: {
    label: "ผ่านเกณฑ์ · ตามคาด",
    tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200",
    color: "bg-emerald-500/80",
  },
  AT_RISK: {
    label: "เสี่ยง · ต้องเร่งปรับปรุง",
    tone: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200",
    color: "bg-amber-500",
  },
  CONCERNING: {
    label: "น่ากังวล · มีโอกาสไม่ผ่าน",
    tone: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200",
    color: "bg-red-500",
  },
  INSUFFICIENT_DATA: {
    label: "ข้อมูลยังน้อย — ประเมินไม่ได้",
    tone: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
    color: "bg-zinc-500",
  },
};
