"use client";

import { useState } from "react";
import type { SupportPriority, SupportStatus } from "@prisma/client";
import { Reply, Trash2, Tag, Inbox, Flag, Building2, Users, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserMultiSelect } from "@/components/admin/user-multi-select";
import { createCase, updateCase, markFirstResponse, deleteCase } from "@/lib/actions/crm-support";
import {
  SUPPORT_CATEGORY_ORDER,
  SUPPORT_CATEGORY_LABEL,
  SUPPORT_CHANNEL_ORDER,
  SUPPORT_CHANNEL_LABEL,
  SUPPORT_PRIORITY_ORDER,
  SUPPORT_PRIORITY_META,
} from "@/lib/crm/crm-meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type UserLite = { id: string; name: string | null; email: string; image: string | null };
export type CustomerLite = { id: string; name: string };

export type SupportCaseRow = {
  id: string;
  subject: string;
  description: string | null;
  category: string;
  channel: string;
  priority: SupportPriority;
  status: SupportStatus;
  customerId: string | null;
  assigneeId: string | null;
  customer: CustomerLite | null;
  assignee: UserLite | null;
  firstResponseDue: string | null;
  firstRespondedAt: string | null;
  resolutionDue: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  slaBreached: boolean;
  createdAt: string;
};

const NONE = "__none__";

export function CaseDialog({
  open,
  onOpenChange,
  editing,
  customers,
  users,
  pending,
  start,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: SupportCaseRow | null;
  customers: CustomerLite[];
  users: UserLite[];
  pending: boolean;
  start: (cb: () => void) => void;
  onDone: () => void;
}) {
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("OTHER");
  const [channel, setChannel] = useState("OTHER");
  const [priority, setPriority] = useState<SupportPriority>("MEDIUM");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [assigneeId, setAssigneeId] = useState<string | null>(null);

  const [lastId, setLastId] = useState<string | null>(null);
  const key = editing?.id ?? "new";
  if (open && lastId !== key) {
    setLastId(key);
    setSubject(editing?.subject ?? "");
    setDescription(editing?.description ?? "");
    setCategory(editing?.category ?? "OTHER");
    setChannel(editing?.channel ?? "OTHER");
    setPriority(editing?.priority ?? "MEDIUM");
    setCustomerId(editing?.customerId ?? null);
    setAssigneeId(editing?.assigneeId ?? null);
  }
  if (!open && lastId !== null) setLastId(null);

  const submit = () => {
    if (!subject.trim()) {
      toast.error("กรอกหัวข้อเคส");
      return;
    }
    start(async () => {
      try {
        const payload = {
          subject: subject.trim(),
          description: description.trim() || null,
          category,
          channel,
          priority,
          customerId,
          contactId: null,
          assigneeId,
        };
        if (editing) await updateCase(editing.id, payload);
        else await createCase(payload);
        toast.success("บันทึกแล้ว");
        onDone();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const respond = () => {
    if (!editing) return;
    start(async () => {
      try {
        await markFirstResponse(editing.id);
        toast.success("บันทึกการตอบกลับครั้งแรกแล้ว");
        onDone();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const del = () => {
    if (!editing) return;
    if (!confirm(`ลบเคส "${editing.subject}"?`)) return;
    start(async () => {
      try {
        await deleteCase(editing.id);
        toast.success("ลบแล้ว");
        onDone();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-h-[92dvh] overflow-y-auto overflow-x-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{editing ? "แก้ไขเคสซัพพอร์ต" : "เพิ่มเคสซัพพอร์ต"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><FileText className="size-3" /> หัวข้อเคส</div>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="เช่น ลูกค้าเข้าใช้งานระบบไม่ได้" autoFocus />
          </div>

          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">รายละเอียด</div>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} placeholder="อธิบายปัญหา/คำร้องของลูกค้า ..." />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Tag className="size-3" /> หมวด</div>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{SUPPORT_CATEGORY_ORDER.map((s) => <SelectItem key={s} value={s}>{SUPPORT_CATEGORY_LABEL[s]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Inbox className="size-3" /> ช่องทาง</div>
              <Select value={channel} onValueChange={setChannel}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{SUPPORT_CHANNEL_ORDER.map((s) => <SelectItem key={s} value={s}>{SUPPORT_CHANNEL_LABEL[s]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Flag className="size-3" /> ความสำคัญ</div>
              <Select value={priority} onValueChange={(v) => setPriority(v as SupportPriority)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{SUPPORT_PRIORITY_ORDER.map((s) => <SelectItem key={s} value={s}><span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", SUPPORT_PRIORITY_META[s].dot)} /> {SUPPORT_PRIORITY_META[s].label}</span></SelectItem>)}</SelectContent>
              </Select>
            </div>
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
        </div>

        <DialogFooter className="flex-wrap gap-2">
          {editing && (
            <div className="mr-auto flex items-center gap-2">
              <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={respond} disabled={pending || !!editing.firstRespondedAt}>
                <Reply className="size-4" /> {editing.firstRespondedAt ? "ตอบแล้ว" : "ตอบกลับครั้งแรก"}
              </Button>
              <Button type="button" size="sm" variant="outline" className="gap-1.5 text-rose-600 hover:text-rose-700 dark:text-rose-300" onClick={del} disabled={pending}>
                <Trash2 className="size-4" /> ลบ
              </Button>
            </div>
          )}
          <Button type="button" size="sm" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={submit} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
