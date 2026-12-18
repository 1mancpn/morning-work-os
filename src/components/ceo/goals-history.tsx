"use client";

import { useState } from "react";
import type { Goal } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Check, X, Minus } from "lucide-react";

type Period = {
  periodStart: Date;
  periodEnd: Date;
  label: string;
  isCurrent: boolean;
  total: number;
  achieved: number;
  achievementRate: number;
  avgProgress: number;
  goals: Goal[];
};

export function GoalsHistory({ weekly, monthly }: { weekly: Period[]; monthly: Period[] }) {
  const [tab, setTab] = useState<"WEEKLY" | "MONTHLY">("WEEKLY");
  const periods = tab === "WEEKLY" ? weekly : monthly;

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-0">
        <div className="flex items-center justify-between border-b border-tint/10 px-4 py-3">
          <h3 className="text-sm font-semibold">ประวัติเป้าหมาย</h3>
          <div className="flex rounded-md border border-tint/10 p-0.5">
            {(["WEEKLY", "MONTHLY"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setTab(s)}
                className={cn(
                  "rounded px-3 py-1 text-xs transition",
                  tab === s ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground",
                )}
              >
                {s === "WEEKLY" ? "รายสัปดาห์" : "รายเดือน"}
              </button>
            ))}
          </div>
        </div>

        {periods.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">ยังไม่มีเป้าหมายย้อนหลัง</p>
        ) : (
          <div className="divide-y divide-tint/5">
            {periods.map((p) => (
              <PeriodRow key={p.periodStart.toISOString()} period={p} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PeriodRow({ period }: { period: Period }) {
  const [open, setOpen] = useState(false);
  const rateColor =
    period.achievementRate >= 80 ? "text-emerald-600 dark:text-emerald-300" : period.achievementRate >= 50 ? "text-amber-600 dark:text-amber-300" : "text-red-600 dark:text-red-300";

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-tint/[0.02]"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm font-medium">
            {period.label}
            {period.isCurrent && (
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-600 dark:text-sky-300">ปัจจุบัน</span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <span>{period.achieved}/{period.total} สำเร็จ</span>
            <span>·</span>
            <span>{period.avgProgress}% เฉลี่ย</span>
          </div>
        </div>
        <div className={cn("w-24 text-right font-mono text-lg font-semibold tabular-nums", rateColor)}>
          {period.achievementRate}%
        </div>
      </button>

      {open && (
        <div className="space-y-1.5 bg-black/20 px-4 pb-3 pt-1">
          {period.goals.map((g) => (
            <GoalLine key={g.id} goal={g} />
          ))}
        </div>
      )}
    </div>
  );
}

function GoalLine({ goal }: { goal: Goal }) {
  const icon =
    goal.status === "ACHIEVED" ? <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
    : goal.status === "MISSED" || goal.status === "CANCELLED" ? <X className="size-3.5 text-red-600 dark:text-red-400" />
    : <Minus className="size-3.5 text-muted-foreground" />;

  return (
    <div className="flex items-center gap-2 rounded border border-tint/5 bg-tint/[0.02] px-3 py-2 text-xs">
      <span className="shrink-0">{icon}</span>
      <span className={cn("flex-1 truncate", goal.status === "ACHIEVED" && "text-muted-foreground line-through")}>
        {goal.title}
      </span>
      <span className="w-10 text-right font-mono tabular-nums text-muted-foreground">{goal.progress}%</span>
    </div>
  );
}
