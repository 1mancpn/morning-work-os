"use client";

import { useState } from "react";
import { CalendarClock, FileText, Building2, Handshake, Users, Activity as ActivityIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserMultiSelect } from "@/components/admin/user-multi-select";
import { createActivity, updateActivity } from "@/lib/actions/crm-activities";
import { ACTIVITY_ORDER, ACTIVITY_LABEL } from "@/lib/crm/crm-meta";
import { toast } from "sonner";

export type UserLite = { id: string; name: string | null; email: string; image: string | null };
export type CustomerLite = { id: string; name: string };
export type DealLite = { id: string; title: string };

export type ActivityRow = {
  id: string;
  type: string;
  subject: string;
  body: string | null;
  dueAt: string | null;
  done: boolean;
  doneAt: string | null;
  customerId: string | null;
  dealId: string | null;
  assigneeId: string | null;
  customer: CustomerLite | null;
  deal: DealLite | null;
  assignee: UserLite | null;
};

const NONE = "__none__";

// ISO <-> ค่า input[type=datetime-local] (อิงเวลาเครื่องผู้ใช้)
function toInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromInputValue(val: string): string | null {
  if (!val) return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export function ActivityDialog({
  open,
  onOpenChange,
  editing,
  presetDate,
  customers,
  deals,
  users,
  pending,
  start,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: ActivityRow | null;
  presetDate: Date | null;
  customers: CustomerLite[];
  deals: DealLite[];
  users: UserLite[];
  pending: boolean;
  start: (cb: () => void) => void;
  onDone: () => void;
}) {
  const [type, setType] = useState("NOTE");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [dealId, setDealId] = useState<string | null>(null);
  const [assigneeId, setAssigneeId] = useState<string | null>(null);

  const [lastId, setLastId] = useState<string | null>(null);
  const key = editing?.id ?? "new";
  if (open && lastId !== key) {
    setLastId(key);
    setType(editing?.type ?? "NOTE");
    setSubject(editing?.subject ?? "");
    setBody(editing?.body ?? "");
    setDueAt(editing?.dueAt ? toInputValue(editing.dueAt) : presetDate ? toInputValue(presetDate.toISOString()) : "");
    setCustomerId(editing?.customerId ?? null);
    setDealId(editing?.dealId ?? null);
    setAssigneeId(editing?.assigneeId ?? null);
  }
  if (!open && lastId !== null) setLastId(null);

  const submit = () => {
    if (!subject.trim()) {
      toast.error("กรอกหัวข้อกิจกรรม");
      return;
    }
    start(async () => {
      try {
        const payload = {
          type,
          subject: subject.trim(),
          body: body.trim() || null,
          dueAt: fromInputValue(dueAt),
          customerId,
          contactId: null,
          dealId,
          assigneeId,
        };
        if (editing) await updateActivity(editing.id, payload);
        else await createActivity(payload);
        toast.success("บันทึกแล้ว");
        onDone();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-h-[92dvh] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? "แก้ไขกิจกรรม" : "เพิ่มกิจกรรม"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><ActivityIcon className="size-3" /> ประเภท</div>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{ACTIVITY_ORDER.map((s) => <SelectItem key={s} value={s}>{ACTIVITY_LABEL[s]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><CalendarClock className="size-3" /> กำหนด/เวลานัด</div>
              <Input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="w-full" />
            </div>
          </div>

          <div>
            <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><FileText className="size-3" /> หัวข้อ</div>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="เช่น โทรติดตามใบเสนอราคา" autoFocus />
          </div>

          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">รายละเอียด</div>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="โน้ต/บันทึกเพิ่มเติม ..." />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Building2 className="size-3" /> ลูกค้า (ไม่บังคับ)</div>
              <Select value={customerId ?? NONE} onValueChange={(v) => setCustomerId(v === NONE ? null : v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="ไม่ระบุ" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>ไม่ระบุ</SelectItem>
                  {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Handshake className="size-3" /> ดีล (ไม่บังคับ)</div>
              <Select value={dealId ?? NONE} onValueChange={(v) => setDealId(v === NONE ? null : v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="ไม่ระบุ" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>ไม่ระบุ</SelectItem>
                  {deals.map((d) => <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <div className="mb-1.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Users className="size-3" /> ผู้รับผิดชอบ</div>
            <UserMultiSelect
              users={users}
              value={assigneeId ? [assigneeId] : []}
              onChange={(vals) => setAssigneeId(vals.length ? vals[vals.length - 1] : null)}
              valueKey="id"
              collapsible
              placeholder="เลือกผู้รับผิดชอบ"
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={submit} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
