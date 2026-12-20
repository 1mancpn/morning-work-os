"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { updateTaskStage } from "@/lib/actions/tasks";
import { type BoardColumn, paletteOf } from "@/lib/projects/boards";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

// Picks the task's column (stage) on its board — same columns as the board Kanban.
export function TaskStageSelect({ taskId, columns, stage }: { taskId: string; columns: BoardColumn[]; stage: string | null }) {
  const cols = columns;
  const [pending, start] = useTransition();
  const router = useRouter();
  const current = stage && cols.some((c) => c.id === stage) ? stage : cols[0]?.id;
  const currentCol = cols.find((c) => c.id === current);
  const pal = paletteOf(currentCol?.color ?? "zinc");

  const onChange = (v: string) => {
    start(async () => {
      try {
        await updateTaskStage(taskId, v);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Select value={current} onValueChange={onChange} disabled={pending}>
      <SelectTrigger className={cn("h-9 w-[160px] text-sm font-medium", pal.text)}>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className={cn("size-2 shrink-0 rounded-full", pal.dot)} />
          <span className="truncate">{currentCol?.label ?? "—"}</span>
        </span>
      </SelectTrigger>
      <SelectContent>
        {cols.map((c) => {
          const p = paletteOf(c.color ?? "zinc");
          return (
            <SelectItem key={c.id} value={c.id}>
              <span className="flex items-center gap-2">
                <span className={cn("size-2 shrink-0 rounded-full", p.dot)} />
                {c.label}
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
