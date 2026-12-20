"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { updateTaskTitle } from "@/lib/actions/tasks";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

// Inline-editable task title. Renders an <h1>; when canEdit, hovering shows a pencil
// and clicking it swaps in a text field (Enter = save, Esc = cancel).
export function TaskTitleEditor({
  taskId,
  initial,
  canEdit,
}: {
  taskId: string;
  initial: string;
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();

  const save = () => {
    const clean = value.trim();
    if (!clean) {
      toast.error("กรุณากรอกชื่องาน");
      return;
    }
    if (clean === initial) {
      setEditing(false);
      return;
    }
    start(async () => {
      try {
        await updateTaskTitle(taskId, clean);
        toast.success("แก้ไขชื่องานแล้ว");
        setEditing(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  if (!canEdit) {
    return <h1 className="text-lg font-semibold leading-snug text-foreground">{initial}</h1>;
  }

  if (editing) {
    return (
      <div className="flex items-start gap-2">
        <textarea
          autoFocus
          rows={2}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); }
            if (e.key === "Escape") { setValue(initial); setEditing(false); }
          }}
          maxLength={200}
          className="flex-1 resize-none rounded-md border border-tint/20 bg-tint/5 px-2 py-1 text-lg font-semibold leading-snug text-foreground outline-none focus:border-tint/40"
        />
        <div className="flex shrink-0 flex-col gap-1">
          <Button type="button" size="sm" onClick={save} disabled={pending}>{pending ? "..." : "บันทึก"}</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => { setValue(initial); setEditing(false); }} disabled={pending}>ยกเลิก</Button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title="แก้ไขชื่องาน"
      className={cn(
        "group/title -mx-1 flex items-start gap-1.5 rounded-md px-1 text-left transition hover:bg-tint/5",
      )}
    >
      <h1 className="text-lg font-semibold leading-snug text-foreground">{initial}</h1>
      <Pencil className="mt-1 size-3.5 shrink-0 text-muted-foreground opacity-0 transition group-hover/title:opacity-100" />
    </button>
  );
}
