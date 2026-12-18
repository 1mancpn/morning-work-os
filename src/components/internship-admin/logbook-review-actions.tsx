"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Check, X } from "lucide-react";
import { reviewLogbookEntry } from "@/lib/actions/intern-logbook";
import { toast } from "sonner";

export function LogbookReviewActions({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const review = (status: "APPROVED" | "REJECTED") => {
    start(async () => {
      try {
        await reviewLogbookEntry({ id, status, note: note || null });
        toast.success(status === "APPROVED" ? "อนุมัติแล้ว" : "ส่งคืนแก้ไข");
        setOpen(false);
        setNote("");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  if (!open) {
    return (
      <div className="flex shrink-0 gap-1">
        <Button
          size="sm"
          onClick={() => review("APPROVED")}
          disabled={pending}
          className="gap-1.5 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/30"
        >
          <Check className="size-4" /> อนุมัติ
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="gap-1.5 border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300 hover:bg-red-500/10"
        >
          <X className="size-4" /> ขอแก้
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-2 rounded-lg border border-red-500/20 bg-red-500/[0.04] p-3 sm:w-72">
      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="เหตุผลที่ขอให้แก้ไข"
        className="text-xs"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={() => review("REJECTED")}
          disabled={pending || !note.trim()}
          className="flex-1 gap-1.5 bg-red-500/20 text-red-700 dark:text-red-200 hover:bg-red-500/30"
        >
          <X className="size-4" /> ส่งคืน
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setOpen(false);
            setNote("");
          }}
        >
          ยกเลิก
        </Button>
      </div>
    </div>
  );
}
