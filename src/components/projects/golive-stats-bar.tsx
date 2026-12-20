import { Rocket, Hammer, Wrench, Target, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

type Stats = {
  total: number;
  inDev: number;
  inMa: number;
  delivered: number;
  rated: number;
  onTime: number;
  late: number;
  onTimePct: number | null;
  avgLateDays: number;
};

// Portfolio delivery overview. Shown only once there is something delivered to report on.
export function GoLiveStatsBar({ stats }: { stats: Stats }) {
  if (stats.delivered === 0) return null;

  const pct = stats.onTimePct;
  const pctCls =
    pct === null ? "text-muted-foreground"
    : pct >= 80 ? "text-emerald-600 dark:text-emerald-300"
    : pct >= 50 ? "text-amber-600 dark:text-amber-300"
    : "text-red-600 dark:text-red-300";

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Cell icon={<Rocket className="size-4 text-emerald-600 dark:text-emerald-300" />} label="ส่งมอบแล้ว" value={`${stats.delivered}`} sub={`จาก ${stats.total} โปรเจกต์`} />
      <Cell
        icon={<Target className={cn("size-4", pctCls)} />}
        label="ตรงเป้า"
        value={pct === null ? "—" : `${pct}%`}
        sub={stats.rated > 0 ? `${stats.onTime}/${stats.rated} ส่งทันกำหนด` : "ยังไม่มีเป้าให้วัด"}
        valueCls={pctCls}
      />
      <Cell icon={<Clock className="size-4 text-amber-600 dark:text-amber-300" />} label="ส่งช้า" value={`${stats.late}`} sub={stats.late > 0 ? `เฉลี่ยช้า ${stats.avgLateDays} วัน` : "ไม่มีงานเลยกำหนด"} />
      <Cell icon={<Hammer className="size-4 text-amber-600 dark:text-amber-300" />} label="กำลังพัฒนา / MA" value={`${stats.inDev} / ${stats.inMa}`} sub="DEV · ดูแลรักษา" subIcon={<Wrench className="size-3 text-violet-500" />} />
    </div>
  );
}

function Cell({ icon, label, value, sub, valueCls, subIcon }: { icon: React.ReactNode; label: string; value: string; sub: string; valueCls?: string; subIcon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-3.5">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon} {label}</div>
      <div className={cn("mt-1 text-2xl font-bold tabular-nums text-foreground", valueCls)}>{value}</div>
      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">{subIcon}{sub}</div>
    </div>
  );
}
