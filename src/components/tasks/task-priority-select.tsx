"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TaskPriority } from "@prisma/client";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { updateTaskPriority } from "@/lib/actions/tasks";
import { PriorityIcon } from "@/components/tasks/priority-icon";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const OPTIONS: { key: TaskPriority; label: string }[] = [
  { key: "URGENT", label: "เร่งด่วน" },
  { key: "HIGH", label: "สูง" },
  { key: "MEDIUM", label: "ปานกลาง" },
  { key: "LOW", label: "ต่ำ" },
];
const LABEL: Record<string, string> = { URGENT: "เร่งด่วน", HIGH: "สูง", MEDIUM: "ปานกลาง", LOW: "ต่ำ" };
// Tinted trigger per priority so the level reads by colour at a glance.
const PRIORITY_CLS: Record<string, string> = {
  URGENT: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300",
  HIGH: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  MEDIUM: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  LOW: "border-zinc-400/40 bg-zinc-400/10 text-zinc-600 dark:text-zinc-300",
};

export function TaskPrioritySelect({ taskId, priority }: { taskId: string; priority: TaskPriority }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const onChange = (v: string) => {
    start(async () => {
      try {
        await updateTaskPriority(taskId, v as TaskPriority);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Select value={priority} onValueChange={onChange} disabled={pending}>
      <SelectTrigger className={cn("h-8 w-[150px] text-sm font-medium", PRIORITY_CLS[priority])}>
        {/* Show the symbol + label directly so the selected priority reads at a glance. */}
        <span className="flex items-center gap-1.5">
          <PriorityIcon priority={priority} />
          {LABEL[priority] ?? priority}
        </span>
      </SelectTrigger>
      <SelectContent>
        {OPTIONS.map((o) => (
          <SelectItem key={o.key} value={o.key}>
            <span className="flex items-center gap-2">
              <PriorityIcon priority={o.key} />
              {o.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
