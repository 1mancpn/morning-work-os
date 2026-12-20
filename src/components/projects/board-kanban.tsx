"use client";

import { useState, useTransition } from "react";
import type { Task } from "@prisma/client";
import { TaskQuickView } from "@/components/tasks/task-quick-view";
import { useColumnDnd } from "@/components/common/use-column-dnd";
import { updateTaskBoard } from "@/lib/actions/tasks";
import { cn, formatThaiDateShort } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Clock } from "lucide-react";
import { toast } from "sonner";
import { TaskHoverCard } from "@/components/tasks/task-hover-card";
import { PriorityIcon } from "@/components/tasks/priority-icon";
import { GripVertical } from "lucide-react";
import { paletteOf } from "@/lib/projects/boards";

type Person = { id: string; name: string | null; image: string | null; position?: string | null };
type BTask = Task & { assignee?: Person | null; assignees?: Person[] };

// Kanban whose columns are the project's (dynamic) boards — drag a task across
// columns to reassign its board. Controlled: the parent owns the task list so the
// board tabs/counts stay in sync.
export function BoardKanban({
  tasks,
  boards,
  onMove,
}: {
  tasks: BTask[];
  boards: { key: string; label: string; color?: string }[];
  onMove: (id: string, board: string | null) => void;
}) {
  const COLUMNS: { key: "none" | string; label: string; color?: string }[] = [
    { key: "none", label: "ไม่มีบอร์ด", color: "slate" },
    ...boards.map((b) => ({ key: b.key, label: b.label, color: b.color })),
  ];
  const [quickId, setQuickId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ t: BTask; x: number; y: number } | null>(null);
  const [, start] = useTransition();

  const move = (id: string, colKey: string) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    const next = colKey === "none" ? null : colKey;
    if (t.board === next) return;
    const prev = t.board;
    onMove(id, next); // optimistic, in parent
    start(async () => {
      try {
        await updateTaskBoard(id, next);
        toast.success("ย้ายบอร์ดแล้ว");
      } catch (err) {
        onMove(id, prev); // revert
        toast.error(err instanceof Error ? err.message : "ล้มเหลว");
      }
    });
  };
  const dnd = useColumnDnd<string>(move, { onDragStartExtra: () => setHover(null), onDropExtra: () => setHover(null) });
  const dragging = dnd.dragging;

  return (
    <>
    <div className="flex gap-3 overflow-x-auto pb-3">
      {COLUMNS.map((col) => {
        const items = tasks.filter((t) => (col.key === "none" ? !t.board : t.board === col.key));
        const isOver = dnd.isOver(col.key);
        const pal = paletteOf(col.color ?? "zinc");
        return (
          <div
            key={col.key}
            {...dnd.columnProps(col.key)}
            className={cn(
              "flex max-h-[68vh] min-h-[160px] w-72 shrink-0 flex-col overflow-hidden rounded-xl border bg-tint/[0.02] transition-colors",
              isOver ? "border-emerald-400/50 bg-emerald-500/[0.07]" : "border-tint/10",
            )}
          >
            <div className={cn("h-1 w-full shrink-0", pal.dot)} />
            <div className={cn("flex items-center justify-between px-2.5 py-1.5 text-xs font-semibold", pal.text)}>
              <span className="flex min-w-0 items-center gap-1.5">
                <span className={cn("size-2 shrink-0 rounded-full", pal.dot)} />
                <span className="truncate">{col.label}</span>
              </span>
              <span className="rounded-full bg-tint/10 px-1.5 text-[10px] tabular-nums text-muted-foreground">{items.length}</span>
            </div>
            <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2 pt-1">
            {items.map((t) => (
              <div
                key={t.id}
                {...dnd.cardProps(t.id)}
                onMouseEnter={(e) => setHover({ t, x: e.clientX, y: e.clientY })}
                onMouseMove={(e) => setHover({ t, x: e.clientX, y: e.clientY })}
                onMouseLeave={() => setHover(null)}
                className={cn(
                  "group relative cursor-grab rounded-md border border-tint/10 bg-card/60 p-2 shadow-sm transition active:cursor-grabbing hover:border-tint/25 hover:shadow-md hover:shadow-black/20",
                  dnd.dragId === t.id && "opacity-50 ring-2 ring-emerald-400/50",
                )}
              >
                <span className="pointer-events-none absolute right-1 top-1 text-muted-foreground opacity-0 transition group-hover:opacity-100"><GripVertical className="size-3.5" /></span>
                <button type="button" onClick={() => setQuickId(t.id)} className="block w-full text-left">
                  <div className="flex items-center gap-1.5 pr-3">
                    <PriorityIcon priority={t.priority} className="size-3" />
                    <span className="shrink-0 font-mono text-[9px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
                    <span className={cn("flex-1 truncate text-xs", t.status === "DONE" && "text-muted-foreground line-through")}>
                      {t.title}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    {t.dueDate ? (
                      (() => {
                        const due = new Date(t.dueDate);
                        const nowMs = Date.now();
                        const overdue = due.getTime() < nowMs && t.status !== "DONE" && t.status !== "CANCELLED";
                        const soon = !overdue && due.getTime() - nowMs < 3 * 86400000;
                        return (
                          <span className={cn("inline-flex items-center gap-0.5 text-[9px]", overdue ? "text-red-600 dark:text-red-300" : soon ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground")}>
                            <Clock className="size-2.5" /> {formatThaiDateShort(due)}
                          </span>
                        );
                      })()
                    ) : (
                      <span />
                    )}
                    {(() => {
                      const people = (t.assignees && t.assignees.length > 0) ? t.assignees : (t.assignee ? [t.assignee] : []);
                      if (people.length === 0) return null;
                      return (
                        <div className="flex shrink-0 -space-x-1.5">
                          {people.slice(0, 3).map((p) => (
                            <Avatar key={p.id} className="size-4 border border-border" title={`${p.name ?? "ไม่ระบุ"}${p.position ? ` · ${p.position}` : ""}`}>
                              {p.image && <AvatarImage src={p.image} />}
                              <AvatarFallback className="bg-muted text-[7px]">{p.name?.[0] ?? "?"}</AvatarFallback>
                            </Avatar>
                          ))}
                          {people.length > 3 && <span className="flex size-4 items-center justify-center rounded-full border border-border bg-muted text-[7px] text-muted-foreground">+{people.length - 3}</span>}
                        </div>
                      );
                    })()}
                  </div>
                </button>
              </div>
            ))}
            {items.length === 0 && (
              <div className={cn(
                "flex flex-1 items-center justify-center rounded-lg border border-dashed px-2 py-6 text-center text-[11px] transition-colors",
                isOver ? "border-emerald-400/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200" : dragging ? "border-tint/20 text-muted-foreground" : "border-tint/10 text-muted-foreground",
              )}>
                {isOver ? "วางที่นี่" : dragging ? "ลากมาวางได้" : "— ว่าง —"}
              </div>
            )}
            </div>
          </div>
        );
      })}
    </div>
    {hover && !dragging && <TaskHoverCard t={hover.t} x={hover.x} y={hover.y} />}
    <TaskQuickView taskId={quickId} open={quickId !== null} onOpenChange={(o) => { if (!o) setQuickId(null); }} />
    </>
  );
}
