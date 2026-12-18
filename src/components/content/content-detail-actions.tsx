"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteContent } from "@/lib/actions/content";
import { toast } from "sonner";

export function ContentDetailActions({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const del = () => {
    if (!confirm(`ลบคอนเทนต์ "${title}"?`)) return;
    start(async () => {
      try { await deleteContent(id); toast.success("ลบแล้ว"); router.push("/content"); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  return (
    <Button type="button" size="sm" variant="outline" className="gap-1.5 text-red-600 dark:text-red-400 hover:text-red-600 dark:text-red-300" onClick={del} disabled={pending}>
      <Trash2 className="size-3.5" /> ลบ
    </Button>
  );
}
