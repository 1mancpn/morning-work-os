"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteTask } from "@/lib/actions/tasks";
import { toast } from "sonner";

export function DeleteTaskButton({ taskId }: { taskId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const handle = () => {
    if (!confirm("ลบงานนี้หรือไม่? ลบแล้วไม่สามารถกู้คืนได้")) return;
    start(async () => {
      try {
        await deleteTask(taskId);
        toast.success("ลบแล้ว");
        router.push("/tasks");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handle}
      disabled={pending}
      className="gap-2 border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300 hover:bg-red-500/10 hover:text-red-700 dark:text-red-200"
    >
      <Trash2 className="size-4" /> ลบงาน
    </Button>
  );
}
