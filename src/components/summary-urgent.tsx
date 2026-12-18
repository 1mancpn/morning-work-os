"use client";

import { useState } from "react";
import type { Task } from "@prisma/client";
import { Clock, AlertTriangle } from "lucide-react";
import { TaskQuickView } from "@/components/task-quick-view";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, formatThaiDateShort } from "@/lib/utils";

type UTask = Task & { assignee?: { id: string; name: string | null; image: string | null } | null };

const priorityDot: Record<string, string> = { URGENT: "bg-red-500", HIGH: "bg-amber-500", MEDIUM: "bg-sky-500", LOW: "bg-zinc-500" };

// Actionable list: active tasks that are overdue or due within 7 days, click to open.
export function SummaryUrgent({ tasks }: { tasks: UTask[] }) {
  const [quickId, setQuickId] = useState<string | null>(null);
  const now = Date.now();
  const weekAhead = now + 7 * 86400000;

  const items = tasks
    .filter((t) => t.status !== "DONE" && t.status !== "CANCELLED" && t.dueDate && new Date(t.dueDate).getTime() <= weekAhead)
    .map((t) => ({ t, due: new Date(t.dueDate!).getTime() }))
    .sort((a, b) => a.due - b.due);

  const overdueN = items.filter((i) => i.due < now).length;

  if (items.length === 0) {
    return (
      <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><AlertTriangle className="size-4 text-amber-600 dark:text-amber-300" /> งานที่ต้องรีบ</h3>
        <p className="text-xs text-muted-foreground">ไม่มีงานเกินกำหนดหรือใกล้ครบใน 7 วัน 🎉</p>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
      <h3 className="mb-3 flex items-center justify-between text-sm font-semibold text-muted-foreground">
        <span className="flex items-center gap-2"><AlertTriangle className="size-4 text-amber-600 dark:text-amber-300" /> งานที่ต้องรีบ</span>
        <span className="text-[11px] font-normal text-muted-foreground">
          {overdueN > 0 && <span className="text-red-600 dark:text-red-300">เกินกำหนด {overdueN}</span>}
          {overdueN > 0 && " · "}ใกล้ครบ {items.length - overdueN}
        </span>
      </h3>
      <div className="space-y-1">
        {items.slice(0, 12).map(({ t, due }) => {
          const overdue = due < now;
          const days = Math.round((due - now) / 86400000);
          const label = overdue ? `เกิน ${Math.abs(days)} วัน` : days === 0 ? "ครบวันนี้" : `อีก ${days} วัน`;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setQuickId(t.id)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition hover:bg-tint/5",
                overdue ? "border-red-500/25 bg-red-500/[0.05]" : "border-tint/10",
              )}
            >
              <span className={cn("size-1.5 shrink-0 rounded-full", priorityDot[t.priority])} />
              <span className="w-16 shrink-0 truncate font-mono text-[10px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{t.title}</span>
              {t.assignee && (
                <Avatar className="size-5 shrink-0">
                  {t.assignee.image && <AvatarImage src={t.assignee.image} />}
                  <AvatarFallback className="bg-muted text-[8px]">{t.assignee.name?.[0] ?? "?"}</AvatarFallback>
                </Avatar>
              )}
              <span className={cn("flex w-24 shrink-0 items-center justify-end gap-1 text-[11px]", overdue ? "text-red-600 dark:text-red-300" : days <= 2 ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground")}>
                <Clock className="size-3" /> {label}
              </span>
            </button>
          );
        })}
        {items.length > 12 && <p className="px-1 pt-1 text-[11px] text-muted-foreground">และอีก {items.length - 12} งาน</p>}
      </div>
      <TaskQuickView taskId={quickId} open={quickId !== null} onOpenChange={(o) => { if (!o) setQuickId(null); }} />
    </section>
  );
}
