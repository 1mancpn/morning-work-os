import { Badge } from "@/components/ui/badge";
import { CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";
import type { InternInsights } from "@/lib/internship/insights";
import { VERDICT_META } from "@/lib/internship/insights";
import { cn } from "@/lib/utils";

export function InsightSummary({ insights }: { insights: InternInsights }) {
  const v = VERDICT_META[insights.verdict];

  return (
    <div className="space-y-4">
      {/* Health score + verdict */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-tint/10 bg-tint/[0.02] p-4">
        <div className="relative size-20 shrink-0">
          <svg className="size-20 -rotate-90" viewBox="0 0 80 80">
            <circle
              cx="40"
              cy="40"
              r="34"
              stroke="currentColor"
              strokeWidth="6"
              fill="none"
              className="text-tint/10"
            />
            <circle
              cx="40"
              cy="40"
              r="34"
              stroke="currentColor"
              strokeWidth="6"
              fill="none"
              strokeDasharray={`${(insights.healthScore / 100) * 213.6} 213.6`}
              strokeLinecap="round"
              className={
                insights.healthScore >= 70
                  ? "text-emerald-600 dark:text-emerald-400"
                  : insights.healthScore >= 50
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-red-600 dark:text-red-400"
              }
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-bold leading-none">{insights.healthScore}</span>
            <span className="text-[9px] uppercase text-muted-foreground">/100</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
            ภาพรวมสุขภาพการฝึก
          </div>
          <div className="mt-0.5">
            <Badge variant="outline" className={cn("text-sm", v.tone)}>
              {v.label}
            </Badge>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            คำนวณจาก: ชั่วโมงตามเป้า · ความสม่ำเสมอ · คุณภาพ logbook · ตรงเวลา · mood
          </p>
        </div>
      </div>

      {/* Detailed metrics */}
      <div className="grid gap-2 sm:grid-cols-2">
        <Metric
          label="ชั่วโมงตามเป้า"
          value={`${(insights.hoursPace * 100).toFixed(0)}%`}
          sub={`${Math.round(insights.hoursDone)}/${Math.round(insights.expectedHoursToDate)} ชม.`}
          good={insights.hoursPace >= 0.95}
          warn={insights.hoursPace < 0.7}
        />
        <Metric
          label="ความสม่ำเสมอ"
          value={`${(insights.loggingRate * 100).toFixed(0)}%`}
          sub={`${insights.totalLogs} logs / ${insights.workdaysSoFar} วันทำงาน`}
          good={insights.loggingRate >= 0.9}
          warn={insights.loggingRate < 0.5}
        />
        <Metric
          label="คุณภาพ logbook"
          value={`${(insights.approvalRate * 100).toFixed(0)}%`}
          sub={`${insights.approvedLogs} อนุมัติ / ${insights.rejectedLogs} ขอแก้`}
          good={insights.approvalRate >= 0.9}
          warn={insights.approvalRate < 0.7 && insights.approvedLogs + insights.rejectedLogs >= 3}
        />
        <Metric
          label="ตรงเวลา"
          value={`${((1 - insights.backdatedRate) * 100).toFixed(0)}%`}
          sub={
            insights.backdatedRate > 0
              ? `ย้อนหลัง ${insights.avgBackdateDays.toFixed(1)} วัน เฉลี่ย`
              : "ส่งวันเดียวกันตลอด"
          }
          good={insights.backdatedRate < 0.2 && insights.totalLogs >= 5}
          warn={insights.backdatedRate >= 0.5}
        />
      </div>

      {/* Strengths + Concerns */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.04] p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-200">
            <CheckCircle2 className="size-4" /> จุดเด่น
          </h3>
          {insights.strengths.length === 0 ? (
            <p className="text-xs italic text-muted-foreground">ยังไม่มีข้อมูล</p>
          ) : (
            <ul className="space-y-1.5 text-sm text-foreground">
              {insights.strengths.map((s, idx) => (
                <li key={idx} className="flex gap-2">
                  <Sparkles className="mt-0.5 size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-200">
            <AlertTriangle className="size-4" /> สิ่งที่ต้องปรับปรุง
          </h3>
          {insights.concerns.length === 0 ? (
            <p className="text-xs italic text-muted-foreground">ไม่มีข้อกังวล 👍</p>
          ) : (
            <ul className="space-y-1.5 text-sm text-foreground">
              {insights.concerns.map((s, idx) => (
                <li key={idx} className="flex gap-2">
                  <AlertTriangle className="mt-0.5 size-3 shrink-0 text-amber-600 dark:text-amber-400" />
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  sub,
  good,
  warn,
}: {
  label: string;
  value: string;
  sub: string;
  good?: boolean;
  warn?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border p-3",
        good
          ? "border-emerald-500/20 bg-emerald-500/[0.04]"
          : warn
            ? "border-amber-500/20 bg-amber-500/[0.04]"
            : "border-tint/10 bg-tint/[0.02]",
      )}
    >
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
        <span
          className={cn(
            "text-lg font-bold tabular-nums",
            good ? "text-emerald-600 dark:text-emerald-300" : warn ? "text-amber-600 dark:text-amber-300" : "text-foreground",
          )}
        >
          {value}
        </span>
      </div>
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </div>
  );
}
