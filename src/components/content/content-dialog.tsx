"use client";

import { useState, useRef } from "react";
import type { ChannelPlatform, ContentStatus } from "@prisma/client";
import { Play, Send, Link2, Plus, X, Paperclip, FileText, Check, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { PlatformIcon } from "@/components/content/platform-icon";
import { UserPicker } from "@/components/content/content-inline";
import { createContent, updateContent } from "@/lib/actions/content";
import { STATUS_META, STATUS_ORDER, PLATFORM_LABEL } from "@/lib/content/meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type ChannelLite = { id: string; name: string; platform: ChannelPlatform; pageId?: string | null };
export type PagePick = { id: string; name: string; logoUrl: string | null; channels: ChannelLite[] };
export type UserLite = { id: string; name: string | null; email: string; image: string | null };
export type Content = {
  id: string;
  title: string;
  channelId: string | null;
  channel: ChannelLite | null;
  pageName?: string | null;
  status: ContentStatus;
  startAt: string | null;
  publishAt: string | null;
  link: string | null;
  refs: string[];
  brief: string | null;
  note: string | null;
  responsibleId: string | null;
  doerId: string | null;
  reviewerId: string | null;
  posterId: string | null;
  shareProgress?: { done: number; total: number } | null;
};

const ROLES = [
  { key: "responsibleId", label: "ผู้รับผิดชอบ" },
  { key: "doerId", label: "ผู้ทำ" },
  { key: "reviewerId", label: "ผู้ตรวจงาน" },
  { key: "posterId", label: "ผู้โพสต์" },
] as const;

async function uploadFiles(contentId: string, files: File[]) {
  for (const file of files) {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/content/${contentId}/files`, { method: "POST", body: fd });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error ?? `อัปโหลด "${file.name}" ไม่สำเร็จ`);
    }
  }
}

export function ContentDialog({ open, onOpenChange, editing, presetStart, pages, users, pending, start, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; editing: Content | null; presetStart: Date | null; pages: PagePick[]; users: UserLite[]; pending: boolean; start: (cb: () => void) => void; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [channelId, setChannelId] = useState<string>("none");
  const [status, setStatus] = useState<ContentStatus>("IDEA");
  const [startAt, setStartAt] = useState<Date | null>(null);
  const [publishAt, setPublishAt] = useState<Date | null>(null);
  const [link, setLink] = useState("");
  const [refs, setRefs] = useState<string[]>([]);
  const [brief, setBrief] = useState("");
  const [note, setNote] = useState("");
  const [assignees, setAssignees] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [lastId, setLastId] = useState<string | null>(null);
  const key = editing?.id ?? "new";
  if (open && lastId !== key) {
    setLastId(key);
    setTitle(editing?.title ?? "");
    setChannelId(editing?.channelId ?? "none");
    setStatus(editing?.status ?? "IDEA");
    setStartAt(editing?.startAt ? new Date(editing.startAt) : presetStart ?? null);
    setPublishAt(editing?.publishAt ? new Date(editing.publishAt) : null);
    setLink(editing?.link ?? "");
    setRefs(editing?.refs?.length ? editing.refs : []);
    setBrief(editing?.brief ?? "");
    setNote(editing?.note ?? "");
    setAssignees({
      responsibleId: editing?.responsibleId ?? "none",
      doerId: editing?.doerId ?? "none",
      reviewerId: editing?.reviewerId ?? "none",
      posterId: editing?.posterId ?? "none",
    });
    setFiles([]);
  }
  if (!open && lastId !== null) setLastId(null);

  const setRef = (i: number, v: string) => setRefs((r) => r.map((x, j) => (j === i ? v : x)));
  const addRef = () => setRefs((r) => [...r, ""]);
  const delRef = (i: number) => setRefs((r) => r.filter((_, j) => j !== i));
  const pickFiles = (list: FileList | null) => { if (list?.length) setFiles((f) => [...f, ...Array.from(list)]); };

  const submit = () => {
    if (!title.trim()) { toast.error("กรอกหัวข้อคอนเทนต์"); return; }
    start(async () => {
      try {
        const payload = {
          title,
          channelId: channelId === "none" ? null : channelId,
          status,
          startAt: startAt ? startAt.toISOString() : null,
          publishAt: publishAt ? publishAt.toISOString() : null,
          link: link || null,
          refs: refs.map((r) => r.trim()).filter(Boolean),
          brief: brief || null,
          note: note || null,
          responsibleId: assignees.responsibleId === "none" ? null : assignees.responsibleId,
          doerId: assignees.doerId === "none" ? null : assignees.doerId,
          reviewerId: assignees.reviewerId === "none" ? null : assignees.reviewerId,
          posterId: assignees.posterId === "none" ? null : assignees.posterId,
        };
        const res = editing ? await updateContent(editing.id, payload) : await createContent(payload);
        if (files.length && res.id) {
          setUploading(true);
          await uploadFiles(res.id, files);
        }
        toast.success("บันทึกแล้ว");
        onDone();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      } finally {
        setUploading(false);
      }
    });
  };

  const busy = pending || uploading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-h-[92dvh] overflow-y-auto overflow-x-hidden sm:max-w-3xl">
        <DialogHeader><DialogTitle>{editing ? "แก้ไขคอนเทนต์" : "เพิ่มคอนเทนต์"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">หัวข้อคอนเทนต์</div>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น รีลรีวิวสินค้า รอบเดือน มิ.ย." autoFocus />
          </div>

          {/* Visual channel picker — grouped by page, with platform icons */}
          <div>
            <div className="mb-1.5 text-[11px] text-muted-foreground">ช่องทาง</div>
            <div className="space-y-2 rounded-lg border border-tint/10 bg-tint/[0.02] p-2.5">
              <button type="button" onClick={() => setChannelId("none")}
                className={cn("inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition", channelId === "none" ? "border-tint/30 bg-tint/10 text-foreground" : "border-tint/10 text-muted-foreground hover:text-muted-foreground")}>
                {channelId === "none" && <Check className="size-3" />} ไม่ระบุ
              </button>
              {pages.map((p) => (
                <div key={p.id}>
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    {p.logoUrl
                      ? // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.logoUrl} alt="" className="size-4 rounded object-cover" />
                      : <span className="flex size-4 items-center justify-center rounded bg-tint/10 text-[9px] text-muted-foreground">{p.name[0]}</span>}
                    {p.name}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {p.channels.length === 0 && <span className="text-[11px] text-muted-foreground">— ไม่มีช่องทาง —</span>}
                    {p.channels.map((c) => {
                      const on = channelId === c.id;
                      return (
                        <button key={c.id} type="button" onClick={() => setChannelId(c.id)}
                          className={cn("inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition", on ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200" : "border-tint/10 bg-tint/[0.02] text-muted-foreground hover:border-tint/25")}>
                          <PlatformIcon platform={c.platform} className="size-3.5" /> {PLATFORM_LABEL[c.platform]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">สถานะ</div>
              <Select value={status} onValueChange={(v) => setStatus(v as ContentStatus)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{STATUS_ORDER.map((s) => <SelectItem key={s} value={s}><span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", STATUS_META[s].dot)} /> {STATUS_META[s].label}</span></SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Play className="size-3" /> วันที่เริ่ม</div>
              <DateTimePicker value={startAt} onChange={(d) => setStartAt(d ?? null)} placeholder="เลือกวันเวลา" />
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Send className="size-3" /> วันที่ลงโพสต์</div>
              <DateTimePicker value={publishAt} onChange={(d) => setPublishAt(d ?? null)} placeholder="เลือกวันเวลา" />
            </div>
          </div>

          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">บรีฟ / โจทย์งาน</div>
            <Textarea value={brief} onChange={(e) => setBrief(e.target.value)} rows={3} placeholder="สรุปโจทย์ แนวทาง ขอบเขตงาน สิ่งที่ต้องสื่อสาร ..." />
          </div>

          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">รายละเอียด / แคปชัน</div>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="แคปชัน / รายละเอียดเพิ่มเติม (ไม่บังคับ)" />
          </div>

          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">ลิงก์โพสต์ที่เผยแพร่ (ไม่บังคับ)</div>
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
          </div>

          {/* Multiple reference links */}
          <div>
            <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Link2 className="size-3" /> ลิงก์อ้างอิง / เรฟ (ใส่ได้หลายอัน)</div>
            <div className="space-y-1.5">
              {refs.map((r, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <Input value={r} onChange={(e) => setRef(i, e.target.value)} placeholder="https://... ลิงก์ตัวอย่าง/อ้างอิง" />
                  <button type="button" onClick={() => delRef(i)} className="shrink-0 rounded p-1.5 text-muted-foreground hover:text-red-600 dark:text-red-400"><X className="size-4" /></button>
                </div>
              ))}
              <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={addRef}><Plus className="size-3.5" /> เพิ่มลิงก์อ้างอิง</Button>
            </div>
          </div>

          {/* Assignment */}
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Users className="size-3" /> มอบหมายงาน</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {ROLES.map((r) => (
                <div key={r.key}>
                  <div className="mb-1 text-[11px] text-muted-foreground">{r.label}</div>
                  <UserPicker
                    value={assignees[r.key] && assignees[r.key] !== "none" ? assignees[r.key] : null}
                    onChange={(id) => setAssignees((a) => ({ ...a, [r.key]: id ?? "none" }))}
                    users={users}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Attachments */}
          <div>
            <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Paperclip className="size-3" /> แนบไฟล์ (อัปโหลดหลังกดบันทึก)</div>
            <input ref={fileRef} type="file" multiple hidden onChange={(e) => { pickFiles(e.target.files); e.target.value = ""; }} />
            <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={() => fileRef.current?.click()}><Plus className="size-3.5" /> เลือกไฟล์</Button>
            {files.length > 0 && (
              <div className="mt-1.5 space-y-1">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 rounded-md border border-tint/10 bg-tint/[0.02] px-2 py-1 text-xs text-muted-foreground">
                    <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{f.name}</span>
                    <button type="button" onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))} className="shrink-0 text-muted-foreground hover:text-red-600 dark:text-red-400"><X className="size-3.5" /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={submit} disabled={busy}>{uploading ? "กำลังอัปโหลด..." : busy ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
