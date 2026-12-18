"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteRecruit } from "@/lib/actions/recruit";
import { toast } from "sonner";

// กลับไปหน้าที่มา (list/kanban/calendar + filter เดิม); fallback ไป /recruit เมื่อเปิดจากลิงก์ตรง
export function RecruitBackButton() {
  const router = useRouter();
  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/recruit");
  };
  return (
    <button type="button" onClick={back} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
      <ArrowLeft className="size-4" /> กลับ
    </button>
  );
}

export function RecruitDeleteButton({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const del = () => {
    if (!confirm(`ลบประกาศ "${title}"?`)) return;
    start(async () => {
      try { await deleteRecruit(id); toast.success("ลบแล้ว"); router.push("/recruit"); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };
  return (
    <Button type="button" size="sm" variant="outline" className="gap-1.5 text-red-600 hover:text-red-600 dark:text-red-400" onClick={del} disabled={pending}>
      <Trash2 className="size-3.5" /> ลบ
    </Button>
  );
}
