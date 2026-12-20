"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RichText } from "@/components/common/rich-text";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MessageSquare, Send, Trash2, Paperclip, ImageIcon, X } from "lucide-react";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import { createLogbookComment, deleteLogbookComment } from "@/lib/actions/intern-logbook-comments";
import { toast } from "sonner";

type Attachment = { url: string; name: string; img: boolean };
const attachToHtml = (a: Attachment) =>
  a.img ? `<img src="${a.url}" alt="${a.name}">` : `<a href="${a.url}" target="_blank" rel="noopener">📎 ${a.name}</a>`;

type Comment = {
  id: string;
  body: string;
  authorId: string;
  createdAt: Date;
  author?: {
    id: string;
    name: string | null;
    nickname: string | null;
    image: string | null;
  };
};

export function LogbookComments({
  logbookId,
  comments,
  currentUserId,
  canManageAll = false,
}: {
  logbookId: string;
  comments: Comment[];
  currentUserId: string;
  canManageAll?: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [open, setOpen] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setUploading(true);
    for (const file of files) {
      const img = file.type.startsWith("image/");
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(img ? "/api/uploads/image" : "/api/uploads/file", { method: "POST", body: fd });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "อัปโหลดไม่สำเร็จ");
        const data = await res.json();
        setAttachments((prev) => [...prev, { url: data.url, name: data.name ?? "image", img }]);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "อัปโหลดไม่สำเร็จ");
      }
    }
    setUploading(false);
  };

  const submit = () => {
    if (uploading) return;
    const payload = [body.trim(), ...attachments.map(attachToHtml)].filter(Boolean).join("\n");
    if (!payload) return;
    start(async () => {
      try {
        await createLogbookComment({ logbookId, body: payload });
        setBody("");
        setAttachments([]);
        toast.success("ส่งความคิดเห็นแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const remove = (id: string) => {
    if (!confirm("ลบความคิดเห็นนี้?")) return;
    start(async () => {
      try {
        await deleteLogbookComment(id);
        toast.success("ลบแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  if (!open && comments.length === 0) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground"
      >
        <MessageSquare className="size-3" /> ฝากความคิดเห็น
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-tint/5 bg-tint/[0.02] p-2">
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <MessageSquare className="size-3" /> ความคิดเห็น ({comments.length})
      </div>
      {comments.map((c) => (
        <div key={c.id} className="flex items-start gap-2 text-xs">
          <Avatar className="size-6 shrink-0">
            {c.author?.image && <AvatarImage src={c.author.image} />}
            <AvatarFallback className="bg-muted text-[10px]">
              {c.author?.name?.[0] ?? "?"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 rounded bg-tint/[0.02] p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">
                {c.author?.nickname || c.author?.name || "?"}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {format(c.createdAt, "d MMM HH:mm", { locale: th })}
              </span>
            </div>
            <RichText value={c.body} className="mt-0.5 text-muted-foreground" imgClassName="my-1 max-h-72 rounded-lg border border-tint/10" />
          </div>
          {(c.authorId === currentUserId || canManageAll) && (
            <button
              onClick={() => remove(c.id)}
              className="shrink-0 p-1 text-muted-foreground hover:text-red-600 dark:text-red-400"
            >
              <Trash2 className="size-3" />
            </button>
          )}
        </div>
      ))}
      {open || comments.length > 0 ? (
        <div className="space-y-1.5">
          <div className="flex gap-2">
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={2}
              placeholder="ฝากข้อความ..."
              className="text-xs"
              onPaste={(e) => {
                const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
                if (imgs.length) { e.preventDefault(); uploadFiles(imgs); }
              }}
            />
            <input ref={fileRef} type="file" multiple hidden onChange={(e) => { uploadFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
            <Button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} size="sm" variant="outline" className="self-end" title="แนบรูป / ไฟล์">
              <Paperclip className="size-3" />
            </Button>
            <Button
              onClick={submit}
              disabled={pending || uploading || (!body.trim() && attachments.length === 0)}
              size="sm"
              className="self-end gap-1"
            >
              <Send className="size-3" />
            </Button>
          </div>
          {(attachments.length > 0 || uploading) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {attachments.map((a, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded border border-tint/10 bg-tint/5 px-1.5 py-0.5 text-[11px] text-muted-foreground">
                  {a.img ? <ImageIcon className="size-3" /> : <Paperclip className="size-3" />}
                  <span className="max-w-[120px] truncate">{a.name}</span>
                  <button type="button" onClick={() => setAttachments((prev) => prev.filter((_, j) => j !== i))} className="hover:text-red-600 dark:hover:text-red-400" aria-label="ลบไฟล์แนบ">
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {uploading && <span className="text-[11px] text-muted-foreground">กำลังอัปโหลด…</span>}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
