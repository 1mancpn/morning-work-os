"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { approveLogbook, rejectLogbook, addLogbookComment } from "@/lib/actions/mentor-actions";
import { toast } from "sonner";
import { Check, X, MessageSquare } from "lucide-react";

export function LogbookReviewPanel({
  internshipId,
  entryId,
  currentStatus,
}: {
  internshipId: string;
  entryId: string;
  currentStatus: string;
}) {
  const [pending, start] = useTransition();
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [showComment, setShowComment] = useState(false);
  const [comment, setComment] = useState("");
  const router = useRouter();

  const approve = () => {
    start(async () => {
      try {
        await approveLogbook(internshipId, entryId);
        toast.success("อนุมัติแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const reject = () => {
    if (!rejectReason.trim()) {
      toast.error("กรุณาระบุเหตุผล");
      return;
    }
    start(async () => {
      try {
        await rejectLogbook(internshipId, entryId, rejectReason.trim());
        toast.success("ปฏิเสธแล้ว");
        setShowReject(false);
        setRejectReason("");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const submitComment = () => {
    if (!comment.trim()) return;
    start(async () => {
      try {
        await addLogbookComment({ internshipId, entryId, body: comment.trim() });
        toast.success("แสดงความเห็นแล้ว");
        setComment("");
        setShowComment(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="mt-3 space-y-2 border-t border-tint/5 pt-3">
      <div className="flex flex-wrap gap-2">
        {currentStatus === "SUBMITTED" && (
          <>
            <Button size="sm" onClick={approve} disabled={pending} className="h-7 gap-1 bg-emerald-500/80 text-[11px] hover:bg-emerald-500">
              <Check className="size-3" /> อนุมัติ
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowReject((o) => !o)} disabled={pending} className="h-7 gap-1 border-red-500/30 bg-red-500/5 text-[11px] text-red-600 dark:text-red-300 hover:bg-red-500/10">
              <X className="size-3" /> ปฏิเสธ
            </Button>
          </>
        )}
        <Button size="sm" variant="outline" onClick={() => setShowComment((o) => !o)} disabled={pending} className="h-7 gap-1 border-tint/10 bg-tint/5 text-[11px]">
          <MessageSquare className="size-3" /> คอมเมนต์
        </Button>
      </div>

      {showReject && (
        <div className="space-y-2 rounded-md border border-red-500/20 bg-red-500/[0.04] p-2">
          <Input
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="เหตุผลที่ปฏิเสธ..."
            className="h-7 text-xs"
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={reject} disabled={pending || !rejectReason.trim()} className="h-7 text-[11px]">
              ยืนยันปฏิเสธ
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowReject(false); setRejectReason(""); }} className="h-7 text-[11px]">
              ยกเลิก
            </Button>
          </div>
        </div>
      )}

      {showComment && (
        <div className="space-y-2 rounded-md border border-tint/10 bg-tint/[0.02] p-2">
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            placeholder="พิมพ์คอมเมนต์..."
            maxLength={1000}
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={submitComment} disabled={pending || !comment.trim()} className="h-7 text-[11px]">
              ส่งคอมเมนต์
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowComment(false); setComment(""); }} className="h-7 text-[11px]">
              ยกเลิก
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
