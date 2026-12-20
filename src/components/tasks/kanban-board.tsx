"use client";

import { useState, useTransition } from "react";
import type { Task, TaskStatus } from "@prisma/client";
import { updateTaskStatus } from "@/lib/actions/tasks";
import { useColumnDnd } from "@/components/common/use-column-dnd";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Flag, Clock, Paperclip, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { taskHref } from "@/lib/tasks/href";

const COLUMNS: { key: TaskStatus; label: string; tone: string }[] = [
  { key: "TODO", label: "รอทำ", tone: "text-muted-foreground" },
  { key: "IN_PROGRESS", label: "กำลังทำ", tone: "text-amber-600 dark:text-amber-300" },
  { key: "BLOCKED", label: "ติดขัด", tone: "text-red-600 dark:text-red-300" },
  { key: "DONE", label: "เสร็จ", tone: "text-emerald-600 dark:text-emerald-300" },
];

const priorityDot: Record<string, string> = {
  URGENT: "bg-red-500",
  HIGH: "bg-amber-500",
  MEDIUM: "bg-sky-500",
  LOW: "bg-zinc-500",
};

type KanbanTask = Task & { _count?: { attachments: number; comments: number }; project?: { slug: string } | null };

export function KanbanBoard({ tasks: initial }: { tasks: KanbanTask[] }) {
  const [tasks, setTasks] = useState(initial);
  const [, start] = useTransition();

  const move = (taskId: string, status: TaskStatus) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === status) return;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    start(async () => {
      try {
        await updateTaskStatus(taskId, status);
        toast.success("ย้ายแล้ว");
      } catch (e) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: task.status } : t)));
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };
  const dnd = useColumnDnd<TaskStatus>(move);

  return (
    <div className="grid gap-4 md:grid-cols-4">
      {COLUMNS.map((col) => {
        const items = tasks.filter((t) => t.status === col.key);
        const isOver = dnd.isOver(col.key);
        return (
          <div
            key={col.key}
            {...dnd.columnProps(col.key)}
            className={cn(
              "flex min-h-[60vh] flex-col rounded-xl border border-tint/10 bg-tint/[0.02] p-3 transition-colors",
              isOver && "border-tint/30 bg-tint/[0.05]",
            )}
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <h3 className={cn("text-sm font-semibold", col.tone)}>{col.label}</h3>
              <span className="rounded-full bg-tint/5 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                {items.length}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-2">
              {items.map((t) => (
                <Link
                  href={taskHref(t.id, t.project?.slug)}
                  key={t.id}
                  {...dnd.cardProps(t.id)}
                  className="group block cursor-grab rounded-lg border border-tint/10 bg-gradient-to-b from-tint/[0.04] to-transparent p-3 transition-colors active:cursor-grabbing hover:border-tint/20"
                >
                  <div className="flex items-start gap-2">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", priorityDot[t.priority])} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium leading-snug">{t.title}</div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <Badge variant="outline" className="border-tint/10 bg-tint/5 px-1.5 py-0 text-[10px]">
                          <Flag className="mr-1 size-2.5" />
                          {t.priority}
                        </Badge>
                        {t.dueDate && (
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Clock className="size-2.5" />
                            {new Date(t.dueDate).toLocaleDateString("th-TH", { day: "numeric", month: "short" })}
                          </span>
                        )}
                        {(t._count?.attachments ?? 0) > 0 && (
                          <span className="flex items-center gap-0.5 text-muted-foreground">
                            <Paperclip className="size-2.5" />
                            {t._count!.attachments}
                          </span>
                        )}
                        {(t._count?.comments ?? 0) > 0 && (
                          <span className="flex items-center gap-0.5 text-muted-foreground">
                            <MessageSquare className="size-2.5" />
                            {t._count!.comments}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
              {items.length === 0 && (
                <div className="rounded-lg border border-dashed border-tint/10 py-8 text-center text-xs text-muted-foreground">
                  ว่าง
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
