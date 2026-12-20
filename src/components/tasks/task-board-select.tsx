"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { updateTaskBoard } from "@/lib/actions/tasks";
import { paletteOf } from "@/lib/projects/boards";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function TaskBoardSelect({
  taskId,
  board,
  boards = [],
}: {
  taskId: string;
  board: string | null;
  boards?: { key: string; label: string; color?: string | null }[];
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const onChange = (v: string) => {
    const next = v === "none" ? null : v;
    start(async () => {
      try {
        await updateTaskBoard(taskId, next);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  // The task's current board may have been deleted — keep showing its key so the
  // value isn't silently lost.
  const value = board ?? "none";
  const current = boards.find((b) => b.key === board);
  const hasCurrent = !board || !!current;
  const pal = board ? paletteOf(current?.color ?? "zinc") : null;

  return (
    <Select value={value} onValueChange={onChange} disabled={pending}>
      <SelectTrigger className={cn("h-8 w-[116px] shrink-0 text-xs font-medium", pal?.text)}>
        <span className="flex min-w-0 items-center gap-1.5">
          {pal && <span className={cn("size-2 shrink-0 rounded-full", pal.dot)} />}
          <span className="truncate">{board ? current?.label ?? board : "ไม่มีบอร์ด"}</span>
        </span>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">ไม่มีบอร์ด</SelectItem>
        {boards.map((b) => (
          <SelectItem key={b.key} value={b.key}>
            <span className="flex items-center gap-2">
              <span className={cn("size-2 shrink-0 rounded-full", paletteOf(b.color ?? "zinc").dot)} />
              {b.label}
            </span>
          </SelectItem>
        ))}
        {!hasCurrent && board && <SelectItem value={board}>{board}</SelectItem>}
      </SelectContent>
    </Select>
  );
}
