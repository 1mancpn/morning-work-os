"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { deleteKnowledgePage } from "@/lib/actions/knowledge-pages";
import { toast } from "sonner";

export function DeletePageButton({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const del = () => {
    if (!confirm(`ลบ "${title}" และหน้าย่อยทั้งหมด?`)) return;
    start(async () => {
      try {
        await deleteKnowledgePage(id);
        toast.success("ลบแล้ว");
        router.push("/handbook");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={del}
      disabled={pending}
      className="gap-1.5 border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300 hover:bg-red-500/10"
    >
      <Trash2 className="size-3.5" /> ลบ
    </Button>
  );
}
