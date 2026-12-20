"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ExternalLink, Clock, FolderKanban, Star, Tag } from "lucide-react";
import { PriorityIcon } from "@/components/tasks/priority-icon";
import { getTaskModalData, updateTaskDescription } from "@/lib/actions/tasks";
import { toast } from "sonner";
import { formatThaiDate, formatTime, cn } from "@/lib/utils";
import { descToText, linkifyHtml } from "@/lib/tasks/desc-text";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeRehypePlugins } from "@/lib/safe-markdown";
import { markdownImg } from "@/components/common/zoomable-image";
import { TaskCommentSection } from "@/components/tasks/task-comment-section";
import { TaskAttachmentGallery } from "@/components/tasks/task-attachment-gallery";
import { taskHref } from "@/lib/tasks/href";

const proseCls =
  "prose dark:prose-invert prose-sm max-w-none break-words prose-p:my-1.5 prose-a:text-sky-600 dark:text-sky-300 prose-a:break-all prose-headings:mt-2 prose-li:my-0.5 prose-img:rounded-lg [&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pl-0 [&_ul[data-type=taskList]_li]:flex [&_ul[data-type=taskList]_li]:items-start [&_ul[data-type=taskList]_li]:gap-2 [&_ul[data-type=taskList]_li]:cursor-pointer [&_input[type=checkbox]]:mt-1 [&_input[type=checkbox]]:cursor-pointer [&_input[type=checkbox]]:accent-emerald-500";

type Data = Awaited<ReturnType<typeof getTaskModalData>>;

const priorityColor: Record<string, string> = {
  URGENT: "bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/30",
  HIGH: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30",
  MEDIUM: "bg-sky-500/10 text-sky-600 dark:text-sky-300 border-sky-500/30",
  LOW: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
};

const statusTone: Record<string, string> = {
  TODO: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
  IN_PROGRESS: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30",
  BLOCKED: "bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/30",
  DONE: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30",
  CANCELLED: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
};
const PRIORITY_TH: Record<string, string> = { URGENT: "เร่งด่วน", HIGH: "สูง", MEDIUM: "ปานกลาง", LOW: "ต่ำ" };
const STATUS_TH: Record<string, string> = { TODO: "รอทำ", IN_PROGRESS: "กำลังทำ", BLOCKED: "ติดขัด", DONE: "เสร็จ", CANCELLED: "ยกเลิก" };

export function TaskQuickView({
  taskId,
  open,
  onOpenChange,
}: {
  taskId: string | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [data, setData] = useState<Data>(null);
  const [loading, setLoading] = useState(false);

  // Tick a checklist item in the quick view. Checkboxes are uncontrolled
  // (defaultChecked) so the native toggle just works; we flip the matching item
  // in the SOURCE html and save (revert on error).
  const onCheckboxChange = (e: React.ChangeEvent<HTMLDivElement>) => {
    const input = e.target as unknown as HTMLInputElement;
    if (input.tagName !== "INPUT" || input.type !== "checkbox" || !data) return;
    const boxes = Array.from(e.currentTarget.querySelectorAll('li[data-type="taskItem"] input[type="checkbox"]'));
    const idx = boxes.indexOf(input);
    if (idx === -1) return;
    const prev = data.description ?? "";
    let next = prev;
    try {
      const doc = new DOMParser().parseFromString(`<body>${prev}</body>`, "text/html");
      const li = Array.from(doc.querySelectorAll('li[data-type="taskItem"]'))[idx];
      if (!li) return;
      const checked = li.getAttribute("data-checked") === "true";
      li.setAttribute("data-checked", checked ? "false" : "true");
      const cb = li.querySelector('input[type="checkbox"]');
      if (cb) { if (checked) cb.removeAttribute("checked"); else cb.setAttribute("checked", "checked"); }
      next = doc.body.innerHTML;
    } catch { return; }
    setData({ ...data, description: next });
    updateTaskDescription(data.id, next).catch(() => {
      setData((d) => (d ? { ...d, description: prev } : d));
      toast.error("บันทึกไม่สำเร็จ (อาจไม่มีสิทธิ์แก้)");
    });
  };

  // Refetch the modal data. silent = no loading skeleton (used after comment mutations).
  const load = useCallback(async (silent = false) => {
    if (!taskId) return;
    if (!silent) { setLoading(true); setData(null); }
    try { const d = await getTaskModalData(taskId); setData(d); } catch {} finally { if (!silent) setLoading(false); }
  }, [taskId]);

  useEffect(() => { if (open && taskId) load(); }, [open, taskId, load]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto overflow-x-hidden sm:max-w-4xl">
        {loading ? (
          <div className="space-y-3 py-4">
            <DialogHeader>
              <DialogTitle className="sr-only">กำลังโหลดงาน</DialogTitle>
            </DialogHeader>
            <div className="h-5 w-2/3 animate-pulse rounded bg-tint/10" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-tint/5" />
            <div className="h-20 w-full animate-pulse rounded bg-tint/5" />
          </div>
        ) : !data ? (
          <div className="py-10 text-center">
            <DialogHeader>
              <DialogTitle className="text-base font-medium text-foreground">เปิดงานนี้ไม่ได้</DialogTitle>
            </DialogHeader>
            <p className="mt-2 text-sm text-muted-foreground">ไม่พบงาน หรือคุณไม่มีสิทธิ์ดูงานนี้</p>
          </div>
        ) : (
          <>
            <DialogHeader>
              <div className="flex items-start justify-between gap-3 pr-6">
                <DialogTitle className="text-lg leading-snug">
                  <span className="mr-1.5 font-mono text-sm text-muted-foreground">{data.code ?? `#${data.number}`}</span>
                  {data.title}
                </DialogTitle>
                <Link
                  href={taskHref(data.id, data.project?.slug)}
                  className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-2.5 py-1 text-xs text-foreground transition hover:border-tint/20 hover:bg-tint/10"
                >
                  <ExternalLink className="size-3.5" /> เปิดเต็มหน้า
                </Link>
              </div>
            </DialogHeader>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={cn("gap-1", priorityColor[data.priority])}>
                <PriorityIcon priority={data.priority} /> {PRIORITY_TH[data.priority] ?? data.priority}
              </Badge>
              <Badge variant="outline" className={statusTone[data.status]}>{STATUS_TH[data.status] ?? data.status}</Badge>
              {data.board && (
                <Badge variant="outline" className="border-tint/10 bg-tint/5">
                  <FolderKanban className="mr-1 size-3" /> {data.project?.boards.find((b) => b.key === data.board)?.label ?? data.board}
                </Badge>
              )}
              {data.tags?.map((tag) => (
                <Badge key={tag} variant="outline" className="gap-1 border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-200">
                  <Tag className="size-3" /> {tag}
                </Badge>
              ))}
            </div>

            {/* ผู้รับผิดชอบ — หลักเด่นไว้บนสุด แล้วตามด้วยคนอื่น */}
            {(() => {
              const pid = data.assignee?.id;
              const raw = (data.assignees && data.assignees.length > 0) ? data.assignees : [data.assignee];
              const people = [...raw].sort((a, b) => (a.id === pid ? -1 : b.id === pid ? 1 : 0));
              const primary = people[0];
              const others = people.slice(1);
              return (
                <div className="space-y-2 rounded-lg border border-tint/5 bg-tint/[0.02] p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">ผู้รับผิดชอบ</div>
                  <div className="flex items-center gap-2">
                    <Avatar className="size-7">{primary?.image && <AvatarImage src={primary.image} />}<AvatarFallback className="bg-muted text-xs">{primary?.name?.[0] ?? "?"}</AvatarFallback></Avatar>
                    <span className="text-sm font-semibold text-foreground">{primary?.name ?? "—"}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-200"><Star className="size-3 fill-amber-400 text-amber-600 dark:text-amber-400" /> หลัก</span>
                  </div>
                  {others.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-0.5 text-xs text-muted-foreground">
                      <span className="text-muted-foreground">ร่วมด้วย:</span>
                      {others.map((p) => (
                        <span key={p.id} className="inline-flex items-center gap-1.5" title={p.name ?? undefined}>
                          <Avatar className="size-5">{p.image && <AvatarImage src={p.image} />}<AvatarFallback className="bg-muted text-[9px]">{p.name?.[0] ?? "?"}</AvatarFallback></Avatar>
                          {p.name ?? "—"}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
              {data.project && (
                <Link href={`/projects/${data.project.slug}`} className="text-sky-600 dark:text-sky-300 hover:underline">
                  {data.project.name}
                </Link>
              )}
              {data.dueDate && (
                <span className="flex items-center gap-1">
                  <Clock className="size-3.5" /> {formatThaiDate(data.dueDate)} {formatTime(data.dueDate)}
                </span>
              )}
            </div>

            {descToText(data.description) && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">รายละเอียด</div>
                <div onChange={onCheckboxChange} className={`max-h-56 overflow-y-auto rounded-lg border border-tint/5 bg-tint/[0.02] p-3 ${proseCls}`}>
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={safeRehypePlugins}
                    components={{
                      img: markdownImg("my-1.5 max-h-72 rounded-lg border border-tint/10"),
                      input: ({ checked }) => <input type="checkbox" defaultChecked={!!checked} className="cursor-pointer accent-emerald-500" />,
                    }}
                  >
                    {linkifyHtml(data.description)}
                  </ReactMarkdown>
                </div>
              </div>
            )}

            {data.attachments.length > 0 && (
              <div className="space-y-2 border-t border-tint/10 pt-3">
                <h4 className="text-xs font-semibold text-muted-foreground">ไฟล์แนบ ({data.attachments.length})</h4>
                <TaskAttachmentGallery attachments={data.attachments} />
              </div>
            )}

            <div className="space-y-2 border-t border-tint/10 pt-3">
              <h4 className="text-xs font-semibold text-muted-foreground">ความคิดเห็น ({data.comments.length})</h4>
              <TaskCommentSection taskId={data.id} comments={data.comments} people={data.people ?? []} onMutated={() => load(true)} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
