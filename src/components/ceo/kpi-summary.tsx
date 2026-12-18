import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Clock, CheckCircle2, Timer, Target, Activity } from "lucide-react";
import type { PersonKpi } from "@/lib/kpi";
import { cn } from "@/lib/utils";

function formatHours(h: number | null) {
  if (h == null) return "—";
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  const rem = h % 24;
  return rem === 0 ? `${d}d` : `${d}d ${rem}h`;
}

export function KpiSummary({ kpi }: { kpi: PersonKpi }) {
  const items = [
    {
      icon: CheckCircle2,
      label: "On-time",
      value: kpi.onTimeRate != null ? `${kpi.onTimeRate}%` : "—",
      hint: "เสร็จก่อน due",
      tone: kpi.onTimeRate != null && kpi.onTimeRate >= 80 ? "text-emerald-600 dark:text-emerald-300" : kpi.onTimeRate != null && kpi.onTimeRate >= 50 ? "text-amber-600 dark:text-amber-300" : "text-red-600 dark:text-red-300",
    },
    {
      icon: Clock,
      label: "Cycle time",
      value: formatHours(kpi.avgCycleHours),
      hint: "เฉลี่ย (สร้าง→เสร็จ)",
      tone: "text-sky-600 dark:text-sky-300",
    },
    {
      icon: Timer,
      label: "Active time",
      value: formatHours(kpi.avgActiveHours),
      hint: "เฉลี่ย (เริ่ม→เสร็จ)",
      tone: "text-violet-600 dark:text-violet-300",
    },
    {
      icon: Activity,
      label: "Throughput",
      value: `${kpi.throughput7d}`,
      hint: `งาน/7 วัน · 30d: ${kpi.throughput30d}`,
      tone: "text-amber-600 dark:text-amber-300",
    },
    {
      icon: TrendingUp,
      label: "Completion",
      value: `${kpi.completionRate}%`,
      hint: `${kpi.doneTasks}/${kpi.totalTasks} (90d)`,
      tone: "text-emerald-600 dark:text-emerald-300",
    },
    {
      icon: Target,
      label: "Goals hit",
      value: kpi.goalsAchievementRate != null ? `${kpi.goalsAchievementRate}%` : "—",
      hint: "6 เดือนย้อนหลัง",
      tone: "text-violet-600 dark:text-violet-300",
    },
  ];

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="grid grid-cols-2 gap-0 p-0 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((it, i) => {
          const Icon = it.icon;
          return (
            <div
              key={it.label}
              className={cn(
                "flex flex-col gap-1 border-tint/5 p-3 sm:p-4",
                // mobile 2 cols: border-r on even-idx, border-b except last row
                "[&:nth-child(odd)]:border-r",
                i < items.length - (items.length % 2 === 0 ? 2 : 1) && "border-b",
                // sm 3 cols: reset, border-r except every 3rd
                "sm:[&:nth-child(3n)]:border-r-0 sm:border-r",
                // sm border-b only for top row (first 3)
                "sm:border-b-0",
                i < 3 && "sm:border-b",
                // lg 6 cols: no border-b
                "lg:border-b-0 lg:border-r lg:[&:last-child]:border-r-0",
              )}
            >
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                <Icon className={`size-3.5 ${it.tone}`} />
                {it.label}
              </div>
              <div className={`text-2xl font-semibold tabular-nums ${it.tone}`}>{it.value}</div>
              <div className="text-[10px] text-muted-foreground">{it.hint}</div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function ThroughputTrend({ data }: { data: { week: string; done: number; created: number }[] }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.done, d.created)));
  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Throughput 8 สัปดาห์</h3>
          <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-emerald-500/70" />เสร็จ</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-sky-500/40" />สร้าง</span>
          </div>
        </div>
        <div className="flex items-end gap-1.5">
          {data.map((d) => (
            <div key={d.week} className="group relative flex min-w-0 flex-1 flex-col items-center gap-1">
              {/* hover tooltip */}
              <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg border border-tint/10 bg-card/95 px-2.5 py-1.5 text-[11px] opacity-0 shadow-xl backdrop-blur transition-opacity duration-150 group-hover:opacity-100">
                <div className="mb-0.5 font-medium text-foreground">สัปดาห์ {d.week}</div>
                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-300"><span className="size-1.5 rounded-sm bg-emerald-500/70" /> เสร็จ {d.done}</div>
                <div className="flex items-center gap-1.5 text-sky-600 dark:text-sky-300"><span className="size-1.5 rounded-sm bg-sky-500/40" /> สร้าง {d.created}</div>
                <div className="absolute left-1/2 top-full size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-b border-r border-tint/10 bg-card/95" />
              </div>
              <div className="flex h-24 w-full items-end gap-0.5 rounded-md px-0.5 transition-colors group-hover:bg-tint/[0.04]">
                <div className="flex-1 rounded-t bg-sky-500/40 transition-all group-hover:bg-sky-500/60" style={{ height: `${(d.created / max) * 100}%` }} />
                <div className="flex-1 rounded-t bg-emerald-500/70 transition-all group-hover:bg-emerald-400" style={{ height: `${(d.done / max) * 100}%` }} />
              </div>
              <div className="truncate text-[9px] text-muted-foreground transition-colors group-hover:text-muted-foreground">{d.week}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
