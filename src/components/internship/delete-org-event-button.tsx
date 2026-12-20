"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteOrgEvent } from "@/lib/actions/internship-admin";
import { toast } from "sonner";

export function DeleteOrgEventButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const del = () => {
    if (!confirm("ลบ event นี้?")) return;
    start(async () => {
      try {
        await deleteOrgEvent(id);
        toast.success("ลบแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <button onClick={del} disabled={pending} className="text-muted-foreground transition hover:text-red-600 dark:text-red-400" title="ลบ">
      <Trash2 className="size-3.5" />
    </button>
  );
}
