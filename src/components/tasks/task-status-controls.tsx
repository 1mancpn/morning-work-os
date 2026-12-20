"use client";

import { useTransition } from "react";
import type { TaskStatus } from "@prisma/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updateTaskStatus } from "@/lib/actions/tasks";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const OPTIONS: { status: TaskStatus; label: string; dot: string }[] = [
  { status: "TODO", label: "รอทำ", dot: "bg-zinc-400" },
  { status: "IN_PROGRESS", label: "กำลังทำ", dot: "bg-amber-400" },
  { status: "BLOCKED", label: "ติดขัด", dot: "bg-red-400" },
  { status: "DONE", label: "เสร็จ", dot: "bg-emerald-400" },
];

export function TaskStatusControls({ taskId, currentStatus }: { taskId: string; currentStatus: TaskStatus }) {
  const [pending, start] = useTransition();

  const set = (status: string) => {
    start(async () => {
      try {
        await updateTaskStatus(taskId, status as TaskStatus);
        toast.success("อัพเดทสถานะแล้ว");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Select value={currentStatus} onValueChange={set} disabled={pending}>
      <SelectTrigger className="h-9 w-[150px] text-sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {OPTIONS.map((o) => (
          <SelectItem key={o.status} value={o.status}>
            <span className="flex items-center gap-2">
              <span className={cn("size-2 rounded-full", o.dot)} />
              {o.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
