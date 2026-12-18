"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ensureInternshipForUser } from "@/lib/actions/intern-approvals";
import { toast } from "sonner";

export function BootstrapInternshipButton({ userId }: { userId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  const onClick = () => {
    if (!confirm("สร้าง Internship record ให้นักศึกษาคนนี้?")) return;
    start(async () => {
      try {
        const r = await ensureInternshipForUser(userId);
        toast.success(r.created ? "สร้าง Internship record แล้ว" : "มีอยู่แล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Button
      size="sm"
      onClick={onClick}
      disabled={pending}
      className="gap-1.5 bg-amber-500/20 text-amber-700 dark:text-amber-100 hover:bg-amber-500/30"
    >
      <Wrench className="size-4" />
      {pending ? "กำลังสร้าง..." : "สร้าง Internship record"}
    </Button>
  );
}
