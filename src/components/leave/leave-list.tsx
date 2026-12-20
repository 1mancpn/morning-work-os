"use client";

import { useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cancelLeave, approveLeave, rejectLeave } from "@/lib/actions/leaves";
import { toast } from "sonner";
import { formatThaiDate } from "@/lib/utils";
import { differenceInCalendarDays } from "date-fns";

function leaveDays(start: Date, end: Date, halfDay: boolean): number {
  if (halfDay) return 0.5;
  return Math.max(1, differenceInCalendarDays(end, start) + 1);
}

type Leave = {
  id: string;
  type: "VACATION" | "SICK" | "PERSONAL";
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  startDate: Date;
  endDate: Date;
  halfDay: boolean;
  reason: string;
  emoji: string | null;
  rejectedReason?: string | null;
  user?: { name: string | null; email: string; image: string | null };
};

const TYPE_LABEL: Record<Leave["type"], string> = {
  VACATION: "ลาพักผ่อน",
  SICK: "ลาป่วย",
  PERSONAL: "ลากิจ",
};

const STATUS_STYLE: Record<Leave["status"], string> = {
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300",
  CANCELLED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};

const STATUS_LABEL: Record<Leave["status"], string> = {
  PENDING: "รออนุมัติ",
  APPROVED: "อนุมัติแล้ว",
  REJECTED: "ไม่อนุมัติ",
  CANCELLED: "ยกเลิก",
};

export function LeaveList({
  leaves,
  canCancel = false,
  canApprove = false,
}: {
  leaves: Leave[];
  canCancel?: boolean;
  canApprove?: boolean;
}) {
  const [pending, start] = useTransition();

  const cancel = (id: string) => {
    if (!confirm("ยกเลิกคำขอนี้?")) return;
    start(async () => {
      try { await cancelLeave(id); toast.success("ยกเลิกแล้ว"); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  const approve = (id: string) => {
    start(async () => {
      try { await approveLeave(id); toast.success("อนุมัติและแจ้งเตือนแล้ว"); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  const reject = (id: string) => {
    const reason = prompt("เหตุผลที่ไม่อนุมัติ:");
    if (!reason) return;
    start(async () => {
      try { await rejectLeave(id, reason); toast.success("ปฏิเสธและแจ้งเตือนแล้ว"); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{canApprove ? "คำขอลาทั้งหมด" : "ประวัติการลา"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {leaves.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">ไม่มีคำขอ</p>}
        {leaves.map((l) => {
          const same = l.startDate.getTime() === l.endDate.getTime();
          const days = leaveDays(l.startDate, l.endDate, l.halfDay);
          return (
            <div key={l.id} className="rounded-lg border border-tint/5 bg-tint/[0.02] p-3">
              <div className="flex items-start gap-3">
                {canApprove && l.user && (
                  <Avatar className="size-9">
                    {l.user.image && <AvatarImage src={l.user.image} />}
                    <AvatarFallback className="bg-muted text-xs">{l.user.name?.[0] ?? "?"}</AvatarFallback>
                  </Avatar>
                )}
                <span className="text-2xl leading-none">{l.emoji ?? "📅"}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {canApprove && l.user && <span className="font-medium">{l.user.name ?? l.user.email}</span>}
                    <span className="font-medium">{TYPE_LABEL[l.type]}{l.halfDay && " (ครึ่งวัน)"}</span>
                    <Badge
                      variant="outline"
                      className="border-sky-500/30 bg-sky-500/10 font-mono text-[11px] text-sky-700 dark:text-sky-200"
                    >
                      {days} วัน
                    </Badge>
                    <Badge variant="outline" className={STATUS_STYLE[l.status]}>{STATUS_LABEL[l.status]}</Badge>
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {same ? formatThaiDate(l.startDate) : `${formatThaiDate(l.startDate)} - ${formatThaiDate(l.endDate)}`}
                  </div>
                  {l.reason && <div className="mt-1 text-xs text-muted-foreground">เหตุผล: {l.reason}</div>}
                  {l.rejectedReason && <div className="mt-1 text-xs text-red-600 dark:text-red-300">ไม่ผ่าน: {l.rejectedReason}</div>}
                </div>
                {canCancel && l.status === "PENDING" && (
                  <Button variant="ghost" size="sm" onClick={() => cancel(l.id)} disabled={pending} className="text-xs text-muted-foreground">
                    ยกเลิก
                  </Button>
                )}
                {canApprove && l.status === "PENDING" && (
                  <div className="flex gap-1.5">
                    <Button size="sm" onClick={() => approve(l.id)} disabled={pending} className="gap-1 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/30">
                      อนุมัติ
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => reject(l.id)} disabled={pending} className="border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300">
                      ปฏิเสธ
                    </Button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
