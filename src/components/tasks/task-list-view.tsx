"use client";

import { useState } from "react";
import type { Task } from "@prisma/client";
import { Clock } from "lucide-react";
import { STAGE_COLOR, paletteOf, type BoardColumn } from "@/lib/projects/boards";
import { TaskQuickView } from "@/components/tasks/task-quick-view";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, formatThaiDateShort } from "@/lib/utils";

type ListTask = Task & { assignee?: { id: string; name: string | null; image: string | null } | null };

const priorityDot: Record<string, string> = {
  URGENT: "bg-red-500",
  HIGH: "bg-amber-500",
  MEDIUM: "bg-sky-500",
  LOW: "bg-zinc-500",
};
const priorityLabel: Record<string, string> = { URGENT: "เร่งด่วน", HIGH: "สูง", MEDIUM: "ปานกลาง", LOW: "ต่ำ" };

// Grouped list view — an alternative to the Kanban boards.
// - With `board`: rows grouped by that board's workflow stages.
// - Without `board` (Overview): rows grouped by board (+ "ไม่มีบอร์ด").
export function TaskListView({ tasks, board, columns, boards = [] }: { tasks: ListTask[]; board?: string; columns?: BoardColumn[]; boards?: { key: string; label: string; color?: string }[] }) {
  const [quickId, setQuickId] = useState<string | null>(null);

  const colById = new Map((columns ?? []).map((c) => [c.id, c]));

  let groups: { key: string; label: string; dot?: string; tasks: ListTask[] }[];
  if (board && columns && columns.length > 0) {
    const keys = new Set(columns.map((c) => c.id));
    const stageOf = (t: ListTask) => (t.stage && keys.has(t.stage) ? t.stage : columns[0]?.id);
    groups = columns.map((c) => ({ key: c.id, label: c.label, dot: paletteOf(c.color).dot, tasks: tasks.filter((t) => stageOf(t) === c.id) }));
  } else {
    groups = boards.map((b) => ({ key: b.key, label: b.label, dot: b.color ? paletteOf(b.color).dot : undefined, tasks: tasks.filter((t) => t.board === b.key) }));
    const none = tasks.filter((t) => !t.board);
    if (none.length) groups.push({ key: "NONE", label: "ไม่มีบอร์ด", tasks: none });
  }

  return (
    <>
      <div className="space-y-4">
        {groups.filter((g) => g.tasks.length > 0).map((g) => (
          <div key={g.key}>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              {g.dot && <span className={cn("size-2 rounded-full", g.dot)} />}
              <span>{g.label}</span>
              <span className="rounded-full bg-tint/10 px-1.5 text-[10px] tabular-nums text-muted-foreground">{g.tasks.length}</span>
            </div>
            <div className="overflow-hidden rounded-lg border border-tint/10">
              {g.tasks.map((t, i) => {
                const due = t.dueDate ? new Date(t.dueDate) : null;
                const now = Date.now();
                const overdue = due && due.getTime() < now && t.status !== "DONE" && t.status !== "CANCELLED";
                const soon = due && !overdue && due.getTime() - now < 3 * 86400000;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setQuickId(t.id)}
                    className={cn(
                      "flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-tint/5",
                      i % 2 && "bg-tint/[0.015]",
                    )}
                  >
                    <span className={cn("size-1.5 shrink-0 rounded-full", priorityDot[t.priority])} title={priorityLabel[t.priority]} />
                    <span className="w-16 shrink-0 truncate font-mono text-[10px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
                    <span className={cn("min-w-0 flex-1 truncate text-[13px]", t.status === "DONE" && "text-muted-foreground line-through")}>{t.title}</span>
                    {t.tags?.map((tag) => (
                      <span key={tag} className="hidden shrink-0 rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-700 dark:text-violet-200 sm:inline">{tag}</span>
                    ))}
                    {t.stage && (() => {
                      const col = colById.get(t.stage);
                      const label = col?.label ?? t.stage;
                      const text = col ? paletteOf(col.color).text : STAGE_COLOR[t.stage]?.text ?? "text-muted-foreground";
                      return <span className={cn("hidden shrink-0 rounded px-1.5 py-0.5 text-[10px] sm:inline", text)}>{label}</span>;
                    })()}
                    <span className="hidden w-28 shrink-0 items-center justify-end gap-1.5 sm:flex">
                      {t.assignee ? (
                        <>
                          <Avatar className="size-5">
                            {t.assignee.image && <AvatarImage src={t.assignee.image} />}
                            <AvatarFallback className="bg-muted text-[8px]">{t.assignee.name?.[0] ?? "?"}</AvatarFallback>
                          </Avatar>
                          <span className="truncate text-[11px] text-muted-foreground">{t.assignee.name ?? "—"}</span>
                        </>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">ยังไม่มอบหมาย</span>
                      )}
                    </span>
                    <span className="w-20 shrink-0 text-right">
                      {due ? (
                        <span className={cn("inline-flex items-center gap-0.5 text-[10px]", overdue ? "text-red-600 dark:text-red-300" : soon ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground")}>
                          <Clock className="size-2.5" /> {formatThaiDateShort(due)}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {groups.every((g) => g.tasks.length === 0) && (
          <p className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-10 text-center text-sm text-muted-foreground">ยังไม่มีงาน</p>
        )}
      </div>
      <TaskQuickView taskId={quickId} open={quickId !== null} onOpenChange={(o) => { if (!o) setQuickId(null); }} />
    </>
  );
}
