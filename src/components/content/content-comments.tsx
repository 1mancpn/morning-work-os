"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Send, Paperclip, Trash2, FileText, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MentionTextarea, type MentionPerson } from "@/components/common/mention-textarea";
import { ZoomableImage } from "@/components/common/zoomable-image";
import { addContentComment, deleteContentComment } from "@/lib/actions/content";
import { toast } from "sonner";

type Attachment = { id: string; url: string; name: string; isImage: boolean; isVideo: boolean };
export type CommentView = {
  id: string;
  body: string;
  createdAt: string;
  author: { name: string | null; image: string | null; email: string } | null;
  authorId: string | null;
  attachments: Attachment[];
};

const dt = (s: string) => new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(s));

export function ContentComments({ contentId, initial, currentUserId, canModerate, people = [] }: { contentId: string; initial: CommentView[]; currentUserId?: string; canModerate?: boolean; people?: MentionPerson[] }) {
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const submit = async () => {
    if (!body.trim() && files.length === 0) { toast.error("พิมพ์คอมเมนต์หรือแนบไฟล์"); return; }
    setBusy(true);
    try {
      const { id } = await addContentComment(contentId, body.trim() || "(แนบไฟล์)");
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(`/api/content/comments/${id}/files`, { method: "POST", body: fd });
        if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.error ?? `อัปโหลด "${file.name}" ไม่สำเร็จ`); }
      }
      setBody(""); setFiles([]);
      toast.success("เพิ่มคอมเมนต์แล้ว");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ล้มเหลว");
    } finally { setBusy(false); }
  };

  const del = (c: CommentView) => {
    if (!confirm("ลบคอมเมนต์นี้?")) return;
    start(async () => {
      try { await deleteContentComment(c.id); toast.success("ลบแล้ว"); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
      <div className="border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-foreground">
        <span className="inline-flex items-center gap-1.5"><MessageSquare className="size-4" /> คอมเมนต์งาน <span className="text-xs font-normal text-muted-foreground">({initial.length})</span></span>
      </div>

      <div className="space-y-4 p-4">
        {/* composer */}
        <div className="rounded-lg border border-tint/10 bg-tint/[0.02] p-2.5">
          <MentionTextarea value={body} onChange={setBody} people={people} rows={2} placeholder="เขียนคอมเมนต์ / ฟีดแบ็กงาน… ใช้ @ชื่อ เพื่อ mention" className="resize-none border-0 bg-transparent px-1 py-0.5 focus-visible:ring-0" />
          {files.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {files.map((f, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/[0.03] px-2 py-0.5 text-[11px] text-muted-foreground">
                  <FileText className="size-3 text-muted-foreground" /> <span className="max-w-[140px] truncate">{f.name}</span>
                  <button type="button" onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-red-600 dark:text-red-400"><X className="size-3" /></button>
                </span>
              ))}
            </div>
          )}
          <div className="mt-2 flex items-center justify-between">
            <input ref={fileRef} type="file" multiple hidden onChange={(e) => { const l = e.target.files; if (l?.length) setFiles((f) => [...f, ...Array.from(l)]); e.target.value = ""; }} accept="image/*,video/*,.pdf,.zip" />
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-muted-foreground"><Paperclip className="size-3.5" /> แนบรูป/ไฟล์</button>
            <Button type="button" size="sm" className="gap-1.5" onClick={submit} disabled={busy}>{busy ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />} ส่ง</Button>
          </div>
        </div>

        {/* thread */}
        {initial.length === 0 && <p className="py-2 text-center text-xs text-muted-foreground">ยังไม่มีคอมเมนต์</p>}
        {initial.map((c) => {
          const name = c.author?.name ?? c.author?.email ?? "—";
          const canDel = canModerate || (currentUserId && c.authorId === currentUserId);
          const imgs = c.attachments.filter((a) => a.isImage);
          const vids = c.attachments.filter((a) => a.isVideo);
          const others = c.attachments.filter((a) => !a.isImage && !a.isVideo);
          return (
            <div key={c.id} className="group flex gap-2.5">
              {c.author?.image
                ? // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.author.image} alt="" className="size-7 shrink-0 rounded-full object-cover" />
                : <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-tint/10 text-[11px] text-muted-foreground">{name[0]?.toUpperCase()}</span>}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-foreground">{name}</span>
                  <span className="text-[10px] text-muted-foreground">{dt(c.createdAt)}</span>
                  {canDel && <button type="button" onClick={() => del(c)} disabled={pending} className="ml-auto text-muted-foreground opacity-0 transition hover:text-red-600 dark:text-red-400 group-hover:opacity-100"><Trash2 className="size-3.5" /></button>}
                </div>
                {c.body && <p className="mt-0.5 whitespace-pre-wrap text-sm text-muted-foreground">{c.body}</p>}
                {imgs.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {imgs.map((a) => <ZoomableImage key={a.id} src={a.url} alt={a.name} downloadName={a.name} className="size-20 rounded-lg border border-tint/10 object-cover" />)}
                  </div>
                )}
                {vids.map((a) => <video key={a.id} src={a.url} controls className="mt-1.5 max-h-60 w-full rounded-lg border border-tint/10" />)}
                {others.map((a) => <a key={a.id} href={a.url} download={a.name} className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-sky-600 dark:text-sky-300 hover:underline"><FileText className="size-3.5" /> {a.name}</a>)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
