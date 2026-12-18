"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Send } from "lucide-react";
import { requestApproval } from "@/lib/actions/onboarding";
import { toast } from "sonner";

export function RequestApprovalButton({ disabled }: { disabled: boolean }) {
  const [pending, start] = useTransition();

  const handle = () => {
    start(async () => {
      try {
        await requestApproval();
        toast.success("ส่งคำขอแล้ว — รอการอนุมัติจาก Admin");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Button onClick={handle} disabled={disabled || pending} size="lg" className="gap-2">
      <Send className="size-4" />
      {pending ? "กำลังส่ง..." : "ส่งคำขออนุมัติ"}
    </Button>
  );
}
