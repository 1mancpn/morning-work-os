"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { approveInternLeave, rejectInternLeave } from "@/lib/actions/internship-admin";
import { Check, X } from "lucide-react";
import { toast } from "sonner";

export function LeaveApprovalButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("");
  const router = useRouter();

  const approve = () => {
    start(async () => {
      try {
        await approveInternLeave(id);
        toast.success("อนุมัติลาแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };
  const reject = () => {
    if (!reason.trim()) { toast.error("กรุณาระบุเหตุผล"); return; }
    start(async () => {
      try {
        await rejectInternLeave(id, reason.trim());
        toast.success("ปฏิเสธแล้ว");
        setShowReject(false);
        setReason("");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="space-y-1.5">
      <div className="flex gap-1.5">
        <Button size="sm" onClick={approve} disabled={pending} className="h-7 gap-1 bg-emerald-500/80 text-[11px] hover:bg-emerald-500">
          <Check className="size-3" /> อนุมัติ
        </Button>
        <Button size="sm" variant="outline" onClick={() => setShowReject((o) => !o)} disabled={pending} className="h-7 gap-1 border-red-500/30 bg-red-500/5 text-[11px] text-red-600 dark:text-red-300 hover:bg-red-500/10">
          <X className="size-3" /> ปฏิเสธ
        </Button>
      </div>
      {showReject && (
        <div className="flex gap-1.5">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เหตุผล..." className="h-7 text-xs" />
          <Button size="sm" onClick={reject} disabled={pending || !reason.trim()} className="h-7 text-[11px]">ยืนยัน</Button>
        </div>
      )}
    </div>
  );
}
