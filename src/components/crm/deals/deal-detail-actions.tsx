"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { DealOutcome } from "@prisma/client";
import { Pencil, Trash2, Trophy, XCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DealDialog, type DealRow, type CustomerLite, type StageLite, type UserLite } from "@/components/crm/deals/deal-dialog";
import { setDealOutcome, deleteDeal } from "@/lib/actions/crm-deals";
import { DEAL_OUTCOME_META, LOST_REASON_ORDER, LOST_REASON_LABEL } from "@/lib/crm/crm-meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function DealDetailActions({
  deal,
  customers,
  stages,
  users,
}: {
  deal: DealRow;
  customers: CustomerLite[];
  stages: StageLite[];
  users: UserLite[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [lostOpen, setLostOpen] = useState(false);
  const [lostReason, setLostReason] = useState(deal.lostReason ?? LOST_REASON_ORDER[0]);

  const changeOutcome = (outcome: DealOutcome, reason?: string) => {
    start(async () => {
      try {
        await setDealOutcome(deal.id, outcome, reason);
        toast.success(`อัปเดตเป็น "${DEAL_OUTCOME_META[outcome].label}"`);
        setLostOpen(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const del = () => {
    if (!confirm(`ลบดีล "${deal.title}"?`)) return;
    start(async () => {
      try {
        await deleteDeal(deal.id);
        toast.success("ลบแล้ว");
        router.push("/crm/deals");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <DealDialog
          mode="edit"
          initial={deal}
          customers={customers}
          stages={stages}
          users={users}
          trigger={<Button type="button" size="sm" variant="outline" className="gap-1.5"><Pencil className="size-3.5" /> แก้ไข</Button>}
        />
        <Button type="button" size="sm" variant="outline" onClick={del} disabled={pending} className="gap-1.5 text-rose-600 hover:text-rose-700 dark:text-rose-300">
          <Trash2 className="size-3.5" /> ลบ
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-muted-foreground">สถานะดีล:</span>
        <Button
          type="button"
          size="sm"
          variant={deal.outcome === "WON" ? "default" : "outline"}
          onClick={() => changeOutcome("WON")}
          disabled={pending || deal.outcome === "WON"}
          className={cn("gap-1.5", deal.outcome === "WON" && "bg-emerald-600 hover:bg-emerald-600 text-white")}
        >
          <Trophy className="size-3.5" /> ปิดสำเร็จ
        </Button>
        <Button
          type="button"
          size="sm"
          variant={deal.outcome === "LOST" ? "default" : "outline"}
          onClick={() => setLostOpen((o) => !o)}
          disabled={pending}
          className={cn("gap-1.5", deal.outcome === "LOST" && "bg-rose-600 hover:bg-rose-600 text-white")}
        >
          <XCircle className="size-3.5" /> ไม่สำเร็จ
        </Button>
        {deal.outcome !== "OPEN" && (
          <Button type="button" size="sm" variant="outline" onClick={() => changeOutcome("OPEN")} disabled={pending} className="gap-1.5">
            <RotateCcw className="size-3.5" /> กลับมาเปิด
          </Button>
        )}
      </div>

      {lostOpen && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-rose-500/20 bg-rose-500/[0.04] p-3">
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">เหตุผลที่ไม่สำเร็จ</div>
            <Select value={lostReason} onValueChange={setLostReason}>
              <SelectTrigger size="sm" className="h-8 w-56 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {LOST_REASON_ORDER.map((r) => <SelectItem key={r} value={r}>{LOST_REASON_LABEL[r]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button type="button" size="sm" onClick={() => changeOutcome("LOST", lostReason)} disabled={pending} className="bg-rose-600 hover:bg-rose-600 text-white">
            ยืนยันไม่สำเร็จ
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setLostOpen(false)} disabled={pending}>ยกเลิก</Button>
        </div>
      )}
    </div>
  );
}
