"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { DealOutcome } from "@prisma/client";
import { CalendarClock, Percent, Coins, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserMultiSelect } from "@/components/admin/user-multi-select";
import { createDeal, updateDeal } from "@/lib/actions/crm-deals";
import { SOURCE_ORDER, SOURCE_LABEL } from "@/lib/crm/crm-meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type UserLite = { id: string; name: string | null; email: string; image: string | null };
export type CustomerLite = { id: string; name: string };
export type StageLite = { id: string; label: string; color: string; order: number; probability: number };
export type DealRow = {
  id: string;
  title: string;
  customerId: string;
  customer: { id: string; name: string };
  stageId: string;
  stage: { id: string; label: string; color: string; order: number };
  amount: number;
  probability: number;
  expectedClose: string | null;
  outcome: DealOutcome;
  lostReason: string | null;
  source: string;
  note: string | null;
  ownerId: string | null;
  owner: UserLite | null;
};

export function DealDialog({
  mode,
  initial,
  customers,
  stages,
  users,
  trigger,
}: {
  mode: "create" | "edit";
  initial?: DealRow;
  customers: CustomerLite[];
  stages: StageLite[];
  users: UserLite[];
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const [title, setTitle] = useState(initial?.title ?? "");
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [stageId, setStageId] = useState(initial?.stageId ?? stages[0]?.id ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [probability, setProbability] = useState(initial ? String(initial.probability) : "");
  const [expectedClose, setExpectedClose] = useState(initial?.expectedClose ? initial.expectedClose.slice(0, 10) : "");
  const [source, setSource] = useState(initial?.source ?? "OTHER");
  const [ownerId, setOwnerId] = useState<string | null>(initial?.ownerId ?? null);
  const [note, setNote] = useState(initial?.note ?? "");

  const stageProb = stages.find((s) => s.id === stageId)?.probability ?? 0;

  // เปิด dialog ใหม่ทุกครั้ง = รีเซ็ตฟอร์มกลับเป็นค่าตั้งต้น (กันค่าค้างจากการเปิดก่อนหน้า)
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setTitle(initial?.title ?? "");
    setCustomerId(initial?.customerId ?? "");
    setStageId(initial?.stageId ?? stages[0]?.id ?? "");
    setAmount(initial ? String(initial.amount) : "");
    setProbability(initial ? String(initial.probability) : "");
    setExpectedClose(initial?.expectedClose ? initial.expectedClose.slice(0, 10) : "");
    setSource(initial?.source ?? "OTHER");
    setOwnerId(initial?.ownerId ?? null);
    setNote(initial?.note ?? "");
  }
  if (!open && wasOpen) setWasOpen(false);

  // เปลี่ยนสเตจ → ตั้ง probability เริ่มต้นตามสเตจ (override เองได้)
  const onStageChange = (sid: string) => {
    setStageId(sid);
    const p = stages.find((s) => s.id === sid)?.probability;
    if (p != null) setProbability(String(p));
  };

  const submit = () => {
    if (!title.trim()) { toast.error("กรอกชื่อดีล"); return; }
    if (!customerId) { toast.error("เลือกลูกค้า"); return; }
    if (!stageId) { toast.error("เลือกสเตจ"); return; }
    start(async () => {
      try {
        const payload = {
          title: title.trim(),
          customerId,
          stageId,
          amount: amount.trim() ? Number(amount) : 0,
          probability: probability.trim() ? Number(probability) : stageProb,
          expectedClose: expectedClose || null,
          source,
          note: note.trim() || null,
          ownerId: ownerId || null,
        };
        if (mode === "edit" && initial) await updateDeal(initial.id, payload);
        else await createDeal(payload);
        toast.success("บันทึกแล้ว");
        setOpen(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button type="button" size="sm">เพิ่มดีล</Button>}</DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[92dvh] overflow-y-auto overflow-x-hidden sm:max-w-3xl">
        <DialogHeader><DialogTitle>{mode === "edit" ? "แก้ไขดีล" : "เพิ่มดีลใหม่"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">ชื่อดีล</div>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น ติดตั้งระบบ POS ร้านกาแฟ" autoFocus />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">ลูกค้า</div>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger className="w-full"><SelectValue placeholder="เลือกลูกค้า" /></SelectTrigger>
                <SelectContent>{customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">สเตจ</div>
              <Select value={stageId} onValueChange={onStageChange}>
                <SelectTrigger className="w-full"><SelectValue placeholder="เลือกสเตจ" /></SelectTrigger>
                <SelectContent>{stages.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Coins className="size-3" /> มูลค่า (บาท)</div>
              <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder="0" />
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Percent className="size-3" /> โอกาสปิด %</div>
              <Input value={probability} onChange={(e) => setProbability(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" placeholder={String(stageProb)} />
              <p className="mt-0.5 text-[10px] text-muted-foreground">ค่าเริ่มต้นตามสเตจ {stageProb}%</p>
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><CalendarClock className="size-3" /> คาดว่าจะปิด</div>
              <Input type="date" value={expectedClose} onChange={(e) => setExpectedClose(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">ช่องทางที่มา</div>
              <Select value={source} onValueChange={setSource}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{SOURCE_ORDER.map((s) => <SelectItem key={s} value={s}>{SOURCE_LABEL[s]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Users className="size-3" /> ผู้รับผิดชอบ</div>
              <UserMultiSelect
                users={users}
                value={ownerId ? [ownerId] : []}
                onChange={(vals) => setOwnerId(vals.length ? vals[vals.length - 1] : null)}
                collapsible
                valueKey="id"
                placeholder="เลือกผู้รับผิดชอบ"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">โน้ต</div>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={submit} disabled={pending} className={cn(pending && "opacity-70")}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
