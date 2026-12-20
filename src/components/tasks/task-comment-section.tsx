"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Send, Trash2, X, Reply, Paperclip } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MentionTextarea, type MentionPerson } from "@/components/common/mention-textarea";
import { createTaskComment, deleteTaskComment, updateTaskComment } from "@/lib/actions/task-comments";
import { formatThaiDateShort, formatTime } from "@/lib/utils";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ZoomableImage } from "@/components/common/zoomable-image";

export type CommentData = {
  id: string;
  parentId: string | null;
  source: string;
  authorName: string | null;
  authorEmail: string | null;
  authorImage: string | null;
  body: string;
  remoteCreatedAt: string; // ISO
  remoteUpdatedAt: string | null;
  canEdit: boolean;
  canDelete: boolean;
  attachments: { id: string; filename: string; isImage: boolean }[];
};

export function TaskCommentSection({ taskId, comments, people = [], onMutated }: { taskId: string; comments: CommentData[]; people?: MentionPerson[]; onMutated?: () => void }) {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [pending, start] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [replyFiles, setReplyFiles] = useState<File[]>([]);

  const topLevel = comments
    .filter((c) => !c.parentId)
    .sort((a, b) => new Date(b.remoteCreatedAt).getTime() - new Date(a.remoteCreatedAt).getTime());
  const repliesOf = (id: string) =>
    comments
      .filter((c) => c.parentId === id)
      .sort((a, b) => new Date(a.remoteCreatedAt).getTime() - new Date(b.remoteCreatedAt).getTime());

  const post = (body: string, parentId: string | null, attach: File[], onDone: () => void) => {
    if (!body.trim()) return;
    start(async () => {
      try {
        const res = await createTaskComment({ taskId, body: body.trim(), parentId });
        if (attach.length > 0 && res?.id) {
          const fd = new FormData();
          for (const f of attach) fd.append("files", f);
          const up = await fetch(`/api/comments/${res.id}/attachments`, { method: "POST", body: fd });
          if (!up.ok) toast.error("ส่งคอมเมนต์แล้ว แต่แนบไฟล์ล้มเหลว");
        }
        onDone();
        router.refresh();
        onMutated?.();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ส่งไม่สำเร็จ");
      }
    });
  };

  const saveEdit = (id: string) => {
    if (!editDraft.trim()) return;
    start(async () => {
      try {
        await updateTaskComment({ commentId: id, body: editDraft.trim() });
        setEditingId(null);
        setEditDraft("");
        router.refresh();
        onMutated?.();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "แก้ไขไม่สำเร็จ");
      }
    });
  };

  const onDelete = (id: string) => {
    if (!confirm("ลบความคิดเห็นนี้?")) return;
    setDeletingId(id);
    start(async () => {
      try {
        await deleteTaskComment(id);
        router.refresh();
        onMutated?.();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      } finally {
        setDeletingId(null);
      }
    });
  };

  const renderComment = (c: CommentData, isReply: boolean) => (
    <div className="flex items-start gap-3">
      <Avatar className={cn("shrink-0", isReply ? "size-6" : "size-7")}>
        {c.authorImage && <AvatarImage src={c.authorImage} />}
        <AvatarFallback className="bg-muted text-[10px]">{c.authorName?.[0] ?? "?"}</AvatarFallback>
      </Avatar>
      <div
        className={cn(
          "group min-w-0 flex-1 rounded-lg border border-tint/5 bg-tint/[0.02] p-3",
          deletingId === c.id && "opacity-40",
        )}
      >
        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-foreground">{c.authorName ?? c.authorEmail ?? "ไม่ระบุ"}</span>
          <span className="text-muted-foreground">{formatThaiDateShort(c.remoteCreatedAt)} {formatTime(c.remoteCreatedAt)}</span>
          {c.remoteUpdatedAt && c.remoteUpdatedAt !== c.remoteCreatedAt && (
            <span className="text-[10px] text-muted-foreground">(แก้ไขแล้ว)</span>
          )}
          {c.source !== "MANUAL" && (
            <span className="rounded border border-sky-500/20 bg-sky-500/5 px-1.5 text-[10px] text-sky-600 dark:text-sky-300">{c.source}</span>
          )}
          <div className="ml-auto flex items-center gap-2 opacity-0 transition group-hover:opacity-100">
            {!isReply && (
              <button
                type="button"
                onClick={() => {
                  setReplyingId((r) => (r === c.id ? null : c.id));
                  setReplyDraft("");
                  setReplyFiles([]);
                }}
                disabled={pending}
                className="flex items-center gap-0.5 text-muted-foreground transition hover:text-foreground"
              >
                <Reply className="size-3.5" /> ตอบ
              </button>
            )}
            {c.canEdit && editingId !== c.id && (
              <button type="button" onClick={() => { setEditingId(c.id); setEditDraft(c.body); }} disabled={pending} className="text-muted-foreground transition hover:text-foreground" aria-label="แก้ไข">
                <Pencil className="size-3.5" />
              </button>
            )}
            {c.canDelete && (
              <button type="button" onClick={() => onDelete(c.id)} disabled={pending} className="text-muted-foreground transition hover:text-red-600 dark:text-red-400" aria-label="ลบ">
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        </div>
        {editingId === c.id ? (
          <div className="space-y-2">
            <Textarea
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              rows={3}
              className="resize-none"
              autoFocus
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); saveEdit(c.id); }
                if (e.key === "Escape") { setEditingId(null); setEditDraft(""); }
              }}
            />
            <div className="flex items-center justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => { setEditingId(null); setEditDraft(""); }} className="h-7 gap-1 px-2 text-xs">
                <X className="size-3" /> ยกเลิก
              </Button>
              <Button type="button" size="sm" onClick={() => saveEdit(c.id)} disabled={pending || !editDraft.trim()} className="h-7 px-2 text-xs">
                บันทึก
              </Button>
            </div>
          </div>
        ) : (
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{c.body}</p>
        )}
        {editingId !== c.id && c.attachments.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {c.attachments.map((a) =>
              a.isImage ? (
                <ZoomableImage
                  key={a.id}
                  src={`/api/task-attachments/${a.id}`}
                  alt={a.filename}
                  downloadName={a.filename}
                  className="size-16 rounded-md border border-tint/10 object-cover"
                />
              ) : (
                <a key={a.id} href={`/api/task-attachments/${a.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-xs text-muted-foreground hover:bg-tint/10">
                  <Paperclip className="size-3" /> {a.filename}
                </a>
              ),
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Compose — on top */}
      <form
        onSubmit={(e) => { e.preventDefault(); post(draft, null, files, () => { setDraft(""); setFiles([]); }); }}
        className="space-y-2"
      >
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = Array.from(e.dataTransfer.files);
            if (dropped.length) setFiles((p) => [...p, ...dropped]);
          }}
          onPaste={(e) => {
            const pasted = Array.from(e.clipboardData.files);
            if (pasted.length) setFiles((p) => [...p, ...pasted]);
          }}
        >
          <MentionTextarea
            value={draft}
            onChange={setDraft}
            people={people}
            placeholder="เพิ่มความคิดเห็น... ใช้ @ชื่อ เพื่อ mention · ลาก/วางรูปเพื่อแนบ"
            rows={3}
            className="resize-none"
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); post(draft, null, files, () => { setDraft(""); setFiles([]); }); }
            }}
          />
        </div>
        {files.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {files.map((f, i) => (
              <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1 rounded border border-tint/10 bg-tint/5 px-2 py-0.5 text-[11px] text-muted-foreground">
                <Paperclip className="size-3 text-muted-foreground" /> {f.name}
                <button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-red-600 dark:text-red-400">
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between">
          <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground transition hover:text-foreground">
            <Paperclip className="size-3.5" /> แนบไฟล์
            <input
              type="file"
              multiple
              hidden
              onChange={(e) => { setFiles((p) => [...p, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }}
            />
          </label>
          <Button type="submit" size="sm" disabled={pending || !draft.trim()} className="gap-1.5">
            <Send className="size-3.5" /> ส่ง
          </Button>
        </div>
      </form>

      {/* Threads — newest first */}
      {topLevel.length > 0 && (
        <div className="space-y-4 border-t border-tint/5 pt-4">
          {topLevel.map((c) => (
            <div key={c.id} className="space-y-2">
              {renderComment(c, false)}

              {replyingId === c.id && (
                <div className="ml-10 space-y-2">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); const d = Array.from(e.dataTransfer.files); if (d.length) setReplyFiles((p) => [...p, ...d]); }}
                    onPaste={(e) => { const d = Array.from(e.clipboardData.files); if (d.length) setReplyFiles((p) => [...p, ...d]); }}
                  >
                    <MentionTextarea
                      value={replyDraft}
                      onChange={setReplyDraft}
                      people={people}
                      placeholder="ตอบกลับ... ใช้ @ชื่อ เพื่อ mention · ลาก/วางรูปเพื่อแนบ"
                      rows={2}
                      autoFocus
                      className="resize-none"
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); post(replyDraft, c.id, replyFiles, () => { setReplyDraft(""); setReplyingId(null); setReplyFiles([]); }); }
                        if (e.key === "Escape") { setReplyingId(null); setReplyDraft(""); setReplyFiles([]); }
                      }}
                    />
                  </div>
                  {replyFiles.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {replyFiles.map((f, i) => (
                        <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1 rounded border border-tint/10 bg-tint/5 px-2 py-0.5 text-[11px] text-muted-foreground">
                          <Paperclip className="size-3 text-muted-foreground" /> {f.name}
                          <button type="button" onClick={() => setReplyFiles((p) => p.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-red-600 dark:text-red-400"><X className="size-3" /></button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground transition hover:text-foreground">
                      <Paperclip className="size-3.5" /> แนบไฟล์
                      <input type="file" multiple hidden onChange={(e) => { setReplyFiles((p) => [...p, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }} />
                    </label>
                    <div className="flex items-center gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => { setReplyingId(null); setReplyDraft(""); setReplyFiles([]); }} className="h-7 px-2 text-xs">ยกเลิก</Button>
                      <Button type="button" size="sm" onClick={() => post(replyDraft, c.id, replyFiles, () => { setReplyDraft(""); setReplyingId(null); setReplyFiles([]); })} disabled={pending || !replyDraft.trim()} className="h-7 gap-1 px-2 text-xs">
                        <Send className="size-3" /> ตอบ
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {repliesOf(c.id).map((r) => (
                <div key={r.id} className="ml-10 border-l border-tint/5 pl-3">
                  {renderComment(r, true)}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
