"use client";

import { useState } from "react";
import type { RecruitStatus } from "@prisma/client";
import { Play, Send, CalendarX2, Link2, Users, Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { UserPicker } from "@/components/content/content-inline";
import { createRecruit, updateRecruit } from "@/lib/actions/recruit";
import { STATUS_META, STATUS_ORDER, SOURCE_ORDER, SOURCE_LABEL } from "@/lib/recruit/meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type UserLite = { id: string; name: string | null; email: string; image: string | null };
export type Recruit = {
  id: string;
  title: string;
  position: string | null;
  headcount: number | null;
  source: string;
  status: RecruitStatus;
  startAt: string | null;
  publishAt: string | null;
  closeAt: string | null;
  link: string | null;
  jd: string | null;
  note: string | null;
  responsibleId: string | null;
  reviewerId: string | null;
};

export function RecruitDialog({ open, onOpenChange, editing, presetStart, users, pending, start, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; editing: Recruit | null; presetStart: Date | null; users: UserLite[]; pending: boolean; start: (cb: () => void) => void; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [position, setPosition] = useState("");
  const [headcount, setHeadcount] = useState("");
  const [source, setSource] = useState("OTHER");
  const [status, setStatus] = useState<RecruitStatus>("IDEA");
  const [startAt, setStartAt] = useState<Date | null>(null);
  const [publishAt, setPublishAt] = useState<Date | null>(null);
  const [closeAt, setCloseAt] = useState<Date | null>(null);
  const [link, setLink] = useState("");
  const [jd, setJd] = useState("");
  const [note, setNote] = useState("");
  const [responsibleId, setResponsibleId] = useState<string | null>(null);
  const [reviewerId, setReviewerId] = useState<string | null>(null);

  const [lastId, setLastId] = useState<string | null>(null);
  const key = editing?.id ?? "new";
  if (open && lastId !== key) {
    setLastId(key);
    setTitle(editing?.title ?? "");
    setPosition(editing?.position ?? "");
    setHeadcount(editing?.headcount != null ? String(editing.headcount) : "");
    setSource(editing?.source ?? "OTHER");
    setStatus(editing?.status ?? "IDEA");
    setStartAt(editing?.startAt ? new Date(editing.startAt) : presetStart ?? null);
    setPublishAt(editing?.publishAt ? new Date(editing.publishAt) : null);
    setCloseAt(editing?.closeAt ? new Date(editing.closeAt) : null);
    setLink(editing?.link ?? "");
    setJd(editing?.jd ?? "");
    setNote(editing?.note ?? "");
    setResponsibleId(editing?.responsibleId ?? null);
    setReviewerId(editing?.reviewerId ?? null);
  }
  if (!open && lastId !== null) setLastId(null);

  const submit = () => {
    if (!title.trim()) { toast.error("กรอกหัวข้อประกาศ"); return; }
    start(async () => {
      try {
        const payload = {
          title,
          position: position || null,
          headcount: headcount.trim() ? Number(headcount) : null,
          source,
          status,
          startAt: startAt ? startAt.toISOString() : null,
          publishAt: publishAt ? publishAt.toISOString() : null,
          closeAt: closeAt ? closeAt.toISOString() : null,
          link: link || null,
          jd: jd || null,
          note: note || null,
          responsibleId,
          reviewerId,
        };
        if (editing) await updateRecruit(editing.id, payload);
        else await createRecruit(payload);
        toast.success("บันทึกแล้ว");
        onDone();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-h-[92dvh] overflow-y-auto overflow-x-hidden sm:max-w-5xl">
        <DialogHeader><DialogTitle>{editing ? "แก้ไขประกาศรับสมัคร" : "เพิ่มประกาศรับสมัคร"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">หัวข้อประกาศ</div>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น รับสมัคร Frontend Developer ด่วน" autoFocus />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">ตำแหน่งงาน</div>
              <Input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="เช่น Developer" />
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Hash className="size-3" /> จำนวนที่รับ</div>
              <Input value={headcount} onChange={(e) => setHeadcount(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" placeholder="เช่น 2" />
            </div>
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">ช่องทางที่ลง</div>
              <Select value={source} onValueChange={setSource}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{SOURCE_ORDER.map((s) => <SelectItem key={s} value={s}>{SOURCE_LABEL[s]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">สถานะ</div>
              <Select value={status} onValueChange={(v) => setStatus(v as RecruitStatus)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{STATUS_ORDER.map((s) => <SelectItem key={s} value={s}><span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", STATUS_META[s].dot)} /> {STATUS_META[s].label}</span></SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Play className="size-3" /> วันเริ่มร่าง</div>
              <DateTimePicker value={startAt} onChange={(d) => setStartAt(d ?? null)} placeholder="เลือกวันเวลา" />
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Send className="size-3" /> วันลงประกาศ</div>
              <DateTimePicker value={publishAt} onChange={(d) => setPublishAt(d ?? null)} placeholder="เลือกวันเวลา" />
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><CalendarX2 className="size-3" /> วันปิดรับ</div>
              <DateTimePicker value={closeAt} onChange={(d) => setCloseAt(d ?? null)} placeholder="เลือกวันเวลา" />
            </div>
          </div>

          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">รายละเอียดงาน / JD</div>
            <Textarea value={jd} onChange={(e) => setJd(e.target.value)} rows={4} placeholder="หน้าที่ คุณสมบัติ เงินเดือน สวัสดิการ ..." />
          </div>

          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">โน้ตเพิ่มเติม</div>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="โน้ตภายใน (ไม่บังคับ)" />
          </div>

          <div>
            <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Link2 className="size-3" /> ลิงก์ประกาศที่ลงแล้ว (ไม่บังคับ)</div>
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
          </div>

          <div>
            <div className="mb-1.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Users className="size-3" /> ผู้ดูแลประกาศ</div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">ผู้รับผิดชอบ</div>
                <UserPicker value={responsibleId} onChange={setResponsibleId} users={users} />
              </div>
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">ผู้ตรวจ</div>
                <UserPicker value={reviewerId} onChange={setReviewerId} users={users} />
              </div>
            </div>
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
