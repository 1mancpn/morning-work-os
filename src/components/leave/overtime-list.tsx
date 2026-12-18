"use client";

import { useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Clock } from "lucide-react";
import { cancelOvertime, approveOvertime, rejectOvertime } from "@/lib/actions/overtime";
import { cn, formatThaiDate } from "@/lib/utils";
import { toast } from "sonner";

type OT = {
  id: string;
  date: Date;
  hours: number;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  rejectedReason?: string | null;
  user?: { name: string | null; email: string; image: string | null };
};

const STATUS_STYLE: Record<OT["status"], string> = {
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300",
  CANCELLED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};
const STATUS_LABEL: Record<OT["status"], string> = {
  PENDING: "รออนุมัติ", APPROVED: "อนุมัติแล้ว", REJECTED: "ไม่อนุมัติ", CANCELLED: "ยกเลิก",
};

export function OvertimeList({ items, canCancel = false, canApprove = false }: { items: OT[]; canCancel?: boolean; canApprove?: boolean }) {
  const [pending, start] = useTransition();

  const cancel = (id: string) => {
    if (!confirm("ยกเลิกคำขอโอทีนี้?")) return;
    start(async () => { try { await cancelOvertime(id); toast.success("ยกเลิกแล้ว"); } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); } });
  };
  const approve = (id: string) => start(async () => { try { await approveOvertime(id); toast.success("อนุมัติแล้ว"); } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); } });
  const reject = (id: string) => {
    const reason = prompt("เหตุผลที่ไม่อนุมัติ:");
    if (!reason) return;
    start(async () => { try { await rejectOvertime(id, reason); toast.success("ปฏิเสธแล้ว"); } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); } });
  };

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardHeader className="pb-2"><CardTitle className="text-base">{canApprove ? "คำขอโอทีทั้งหมด" : "ประวัติโอที"}</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">ยังไม่มีคำขอโอที</p>}
        {items.map((o) => (
          <div key={o.id} className="rounded-lg border border-tint/5 bg-tint/[0.02] p-3">
            <div className="flex items-start gap-3">
              {canApprove && o.user && (
                <Avatar className="size-9"><AvatarImage src={o.user.image ?? undefined} /><AvatarFallback className="bg-muted text-xs">{o.user.name?.[0] ?? "?"}</AvatarFallback></Avatar>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {canApprove && o.user && <span className="text-sm font-medium">{o.user.name ?? o.user.email}</span>}
                  <span className="inline-flex items-center gap-1 text-sm font-medium"><Clock className="size-3.5 text-amber-600 dark:text-amber-300" /> {o.hours} ชม.</span>
                  <span className="text-xs text-muted-foreground">{formatThaiDate(o.date)}</span>
                  <Badge variant="outline" className={cn("text-[10px]", STATUS_STYLE[o.status])}>{STATUS_LABEL[o.status]}</Badge>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{o.reason}</div>
                {o.status === "REJECTED" && o.rejectedReason && <div className="mt-1 text-[11px] text-red-600 dark:text-red-300/80">เหตุผล: {o.rejectedReason}</div>}
              </div>
              <div className="flex shrink-0 gap-1.5">
                {canApprove && o.status === "PENDING" && (
                  <>
                    <Button type="button" size="sm" onClick={() => approve(o.id)} disabled={pending} className="h-8 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/30">อนุมัติ</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => reject(o.id)} disabled={pending} className="h-8 text-red-600 dark:text-red-300">ปฏิเสธ</Button>
                  </>
                )}
                {canCancel && o.status === "PENDING" && (
                  <Button type="button" size="sm" variant="outline" onClick={() => cancel(o.id)} disabled={pending} className="h-8 text-muted-foreground">ยกเลิก</Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
