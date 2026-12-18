"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteInternEvent } from "@/lib/actions/mentor-actions";
import { toast } from "sonner";

export function DeleteInternEventButton({ internshipId, eventId }: { internshipId: string; eventId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const del = () => {
    if (!confirm("ลบนัดนี้?")) return;
    start(async () => {
      try {
        await deleteInternEvent(internshipId, eventId);
        toast.success("ลบแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <button
      onClick={del}
      disabled={pending}
      className="shrink-0 text-muted-foreground transition hover:text-red-600 dark:text-red-400"
      title="ลบนัด"
    >
      <Trash2 className="size-3.5" />
    </button>
  );
}
