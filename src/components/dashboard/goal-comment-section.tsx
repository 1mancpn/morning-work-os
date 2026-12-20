"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Send, Pencil, Trash2, X, Paperclip, ImageIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RichText } from "@/components/common/rich-text";
import {
  createGoalComment,
  updateGoalComment,
  deleteGoalComment,
} from "@/lib/actions/goal-comments";
import { formatThaiDate, cn } from "@/lib/utils";
import { toast } from "sonner";
import { isHrEmail } from "@/lib/site-config";

// Build an attachment's stored HTML — images inline (lightbox on view), files as a link.
type Attachment = { url: string; name: string; img: boolean };
const attachToHtml = (a: Attachment) =>
  a.img ? `<img src="${a.url}" alt="${a.name}">` : `<a href="${a.url}" target="_blank" rel="noopener">📎 ${a.name}</a>`;

export type GoalCommentData = {
  id: string;
  authorId: string;
  authorName: string | null;
  authorImage: string | null;
  body: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
};

export function GoalCommentSection({
  goalId,
  currentUserId,
  currentUserName,
  currentUserImage,
  currentUserRole,
  currentUserEmail,
  comments,
  startOpen = false,
}: {
  goalId: string;
  currentUserId: string;
  currentUserName: string | null;
  currentUserImage: string | null;
  currentUserRole: string;
  currentUserEmail?: string | null;
  comments: GoalCommentData[];
  startOpen?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [draft, setDraft] = useState("");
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  // Local mirror of comments that supports optimistic insert/edit/delete.
  // We reset whenever the server-supplied prop changes.
  const [localComments, setLocalComments] = useState<GoalCommentData[]>(comments);
  useEffect(() => {
    setLocalComments(comments);
  }, [comments]);
  const isAdmin =
    ["CEO", "ADMIN"].includes(currentUserRole) ||
    isHrEmail(currentUserEmail);

  // Re-open automatically if there are comments so users see them
  useEffect(() => {
    if (localComments.length > 0) setOpen(true);
  }, [localComments.length]);

  const submit = () => {
    if (uploading) return;
    const body = [draft.trim(), ...attachments.map(attachToHtml)].filter(Boolean).join("\n");
    if (!body) return;
    const savedDraft = draft;
    const savedAttachments = attachments;
    const tmpId = `tmp-${Date.now()}`;
    const now = new Date().toISOString();
    const optimistic: GoalCommentData = {
      id: tmpId,
      authorId: currentUserId,
      authorName: currentUserName,
      authorImage: currentUserImage,
      body,
      createdAt: now,
      updatedAt: now,
    };
    setLocalComments((prev) => [...prev, optimistic]);
    setDraft("");
    setAttachments([]);
    start(async () => {
      try {
        await createGoalComment({ goalId, body });
        router.refresh();
      } catch (e) {
        setLocalComments((prev) => prev.filter((c) => c.id !== tmpId));
        setDraft(savedDraft);
        setAttachments(savedAttachments);
        toast.error(e instanceof Error ? e.message : "ส่งไม่สำเร็จ");
      }
    });
  };

  const saveEdit = (id: string) => {
    const body = editDraft.trim();
    if (!body) return;
    const prevComments = localComments;
    setLocalComments((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, body, updatedAt: new Date().toISOString() } : c,
      ),
    );
    setEditingId(null);
    setEditDraft("");
    start(async () => {
      try {
        await updateGoalComment({ commentId: id, body });
        router.refresh();
      } catch (e) {
        setLocalComments(prevComments);
        toast.error(e instanceof Error ? e.message : "แก้ไขไม่สำเร็จ");
      }
    });
  };

  const onDelete = (id: string) => {
    if (!confirm("ลบความคิดเห็นนี้?")) return;
    const prevComments = localComments;
    setLocalComments((prev) => prev.filter((c) => c.id !== id));
    start(async () => {
      try {
        await deleteGoalComment(id);
        router.refresh();
      } catch (e) {
        setLocalComments(prevComments);
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="mt-3 border-t border-tint/5 pt-3">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground transition hover:text-foreground"
        >
          <MessageSquare className="size-3" />
          {localComments.length > 0 ? `${localComments.length} ความคิดเห็น` : "เพิ่มความคิดเห็น"}
        </button>
      ) : (
        <div className="space-y-2.5">
          {localComments.map((c) => {
            const canEdit = c.authorId === currentUserId;
            const canDelete = canEdit || isAdmin;
            const edited = c.updatedAt !== c.createdAt;
            return (
              <div key={c.id} className="group flex items-start gap-2">
                <Avatar className="size-6 shrink-0">
                  {c.authorImage && <AvatarImage src={c.authorImage} />}
                  <AvatarFallback className="bg-muted text-[9px]">
                    {c.authorName?.[0] ?? "?"}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 rounded-md border border-tint/5 bg-tint/[0.02] p-2">
                  <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-medium text-muted-foreground">
                      {c.authorName ?? "ไม่ระบุ"}
                    </span>
                    <span className="text-muted-foreground">
                      {formatThaiDate(new Date(c.createdAt))}
                    </span>
                    {edited && <span className="text-[10px] text-muted-foreground">(แก้ไขแล้ว)</span>}
                    {(canEdit || canDelete) && editingId !== c.id && (
                      <div className="ml-auto flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(c.id);
                              setEditDraft(c.body);
                            }}
                            disabled={pending}
                            className="text-muted-foreground hover:text-foreground"
                            aria-label="แก้ไข"
                          >
                            <Pencil className="size-3" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDelete(c.id)}
                            disabled={pending}
                            className="text-muted-foreground hover:text-red-600 dark:text-red-400"
                            aria-label="ลบ"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {editingId === c.id ? (
                    <div className="space-y-1.5">
                      <Textarea
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        rows={2}
                        className="resize-none text-sm"
                        autoFocus
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                            e.preventDefault();
                            saveEdit(c.id);
                          }
                          if (e.key === "Escape") {
                            setEditingId(null);
                            setEditDraft("");
                          }
                        }}
                      />
                      <div className="flex justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingId(null);
                            setEditDraft("");
                          }}
                          className="h-6 gap-1 px-2 text-[11px]"
                        >
                          <X className="size-3" /> ยกเลิก
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => saveEdit(c.id)}
                          disabled={pending || editDraft.trim().length === 0}
                          className="h-6 px-2 text-[11px]"
                        >
                          บันทึก
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <RichText value={c.body} className="text-xs text-muted-foreground" imgClassName="my-1 max-h-72 rounded-lg border border-tint/10" />
                  )}
                </div>
              </div>
            );
          })}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className={cn("space-y-1.5", localComments.length > 0 && "pt-1")}
          >
            <div className="flex items-end gap-2">
              <Textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="เพิ่มความคิดเห็น..."
                rows={2}
                className="flex-1 resize-none text-sm"
                onPaste={(e) => {
                  const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
                  if (imgs.length) { e.preventDefault(); uploadFiles(imgs); }
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    submit();
                  }
                }}
              />
              <input ref={fileRef} type="file" multiple hidden onChange={(e) => { uploadFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
              <Button type="button" size="sm" variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading} className="h-9 px-2" title="แนบรูป / ไฟล์">
                <Paperclip className="size-3.5" />
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={pending || uploading || (draft.trim().length === 0 && attachments.length === 0)}
                className="h-9 gap-1 px-2"
              >
                <Send className="size-3.5" />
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
          </form>
          {localComments.length === 0 && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] text-muted-foreground hover:text-muted-foreground"
            >
              ย่อ
            </button>
          )}
        </div>
      )}
    </div>
  );
}
