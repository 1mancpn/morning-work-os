"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { updateTaskDueDate } from "@/lib/actions/tasks";
import { formatThaiDateShort, formatTime } from "@/lib/utils";
import { toast } from "sonner";

export function TaskDueEditor({
  taskId,
  due,
  canEdit,
}: {
  taskId: string;
  due: string | null;
  canEdit: boolean;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const value = due ? new Date(due) : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (!canEdit) {
    return <span>{value ? `${formatThaiDateShort(value)} ${formatTime(value)}` : "ไม่กำหนด"}</span>;
  }

  return (
    <div className={pending ? "opacity-60" : undefined}>
      <DateTimePicker
        value={value}
        minDate={today}
        placeholder="ไม่กำหนด"
        onChange={(d) => {
          start(async () => {
            try {
              await updateTaskDueDate(taskId, d ? d.toISOString() : null);
              toast.success("อัปเดตกำหนดส่งแล้ว");
              router.refresh();
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "ล้มเหลว");
            }
          });
        }}
      />
    </div>
  );
}
