"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { History, Loader2 } from "lucide-react";
import { getMyGoalHistory } from "@/lib/actions/goals";
import type { GoalScope, GoalStatus } from "@prisma/client";
import { cn } from "@/lib/utils";

type Hist = { id: string; title: string; status: GoalStatus; progress: number; periodStart: string; periodEnd: string };

const STATUS: Record<GoalStatus, { label: string; cls: string }> = {
  ACHIEVED: { label: "สำเร็จ", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
  MISSED: { label: "ไม่สำเร็จ", cls: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300" },
  ACTIVE: { label: "กำลังทำ", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300" },
  CANCELLED: { label: "ยกเลิก", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground" },
};

const dm = (iso: string) => new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" }).format(new Date(iso));
const monthY = (iso: string) => new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric", timeZone: "Asia/Bangkok" }).format(new Date(iso));

function periodLabel(scope: GoalScope, start: string, end: string) {
  if (scope === "MONTHLY") return monthY(start);
  if (scope === "QUARTERLY") return `${dm(start)} – ${dm(end)}`;
  return `${dm(start)} – ${dm(end)}`;
}

export function GoalHistoryModal({ scope, userId }: { scope: GoalScope; userId?: string }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Hist[] | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setData(await getMyGoalHistory(scope, userId)); }
    catch { setData([]); }
    finally { setLoading(false); }
  };

  // group by period (periodStart)
  const groups = new Map<string, { start: string; end: string; goals: Hist[] }>();
  for (const g of data ?? []) {
    const k = g.periodStart;
    if (!groups.has(k)) groups.set(k, { start: g.periodStart, end: g.periodEnd, goals: [] });
    groups.get(k)!.goals.push(g);
  }
  const periods = [...groups.values()];

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o && data === null) load(); }}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition hover:text-foreground">
          <History className="size-3.5" /> ดูย้อนหลัง
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[85dvh] gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-tint/10 px-4 py-3">
          <DialogTitle className="text-sm">ประวัติ{scope === "MONTHLY" ? "เป้าหมายรายเดือน" : scope === "QUARTERLY" ? "เป้าหมายรายไตรมาส" : "เป้าหมายรายสัปดาห์"}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[70dvh] space-y-4 overflow-y-auto p-4">
          {loading && <div className="flex items-center justify-center py-10 text-muted-foreground"><Loader2 className="size-5 animate-spin" /></div>}
          {!loading && periods.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">ยังไม่มีประวัติเป้าหมาย</p>}
          {!loading && periods.map((p) => {
            const done = p.goals.filter((g) => g.status === "ACHIEVED").length;
            return (
              <div key={p.start}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-muted-foreground">{periodLabel(scope, p.start, p.end)}</span>
                  <span className="text-muted-foreground">{done}/{p.goals.length} สำเร็จ</span>
                </div>
                <div className="space-y-1.5">
                  {p.goals.map((g) => (
                    <div key={g.id} className="flex items-center gap-2 rounded-lg border border-tint/5 bg-tint/[0.02] px-3 py-2">
                      <span className="min-w-0 flex-1 truncate text-sm text-foreground">{g.title}</span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">{g.progress}%</span>
                      <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px]", STATUS[g.status].cls)}>{STATUS[g.status].label}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
