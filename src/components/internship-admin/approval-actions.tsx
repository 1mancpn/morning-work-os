"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { approveUser, rejectUser } from "@/lib/actions/intern-approvals";
import { toast } from "sonner";

export function ApprovalActions({ userId }: { userId: string }) {
  const [pending, start] = useTransition();
  const [rejectOpen, setRejectOpen] = useState(false);

  const doApprove = () => {
    if (!confirm("อนุมัติคำขอนี้?")) return;
    start(async () => {
      try {
        await approveUser(userId);
        toast.success("อนุมัติและแจ้งเตือนทาง LINE แล้ว", { icon: "🎉" });
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const doReject = (fd: FormData) => {
    start(async () => {
      try {
        await rejectUser({ userId, reason: fd.get("reason") });
        toast.success("ปฏิเสธและแจ้งเตือนแล้ว");
        setRejectOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="flex flex-1 gap-2">
      <Button
        size="sm"
        onClick={doApprove}
        disabled={pending}
        className="flex-1 gap-1.5 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/30"
      >
        <Check className="size-4" /> {pending ? "กำลังอนุมัติ..." : "อนุมัติ"}
      </Button>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogTrigger asChild>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300 hover:bg-red-500/10"
          >
            <X className="size-4" /> ปฏิเสธ
          </Button>
        </DialogTrigger>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>ปฏิเสธคำขอ</DialogTitle>
          </DialogHeader>
          <form action={doReject} className="space-y-4">
            <div className="space-y-1.5">
              <Label>เหตุผล</Label>
              <Textarea
                name="reason"
                required
                rows={3}
                placeholder="ระบุเหตุผลเพื่อแจ้งนักศึกษาทราบ"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRejectOpen(false)}>
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={pending}
                className="bg-red-500/80 hover:bg-red-500"
              >
                {pending ? "กำลังส่ง..." : "ยืนยันปฏิเสธ"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
