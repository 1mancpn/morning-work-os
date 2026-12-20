"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { updateTaskStatus, updateTaskTitle, deleteTask } from "@/lib/actions/tasks";
import type { Task } from "@prisma/client";
import { Check, Play, Pause, Clock, CircleDashed, ChevronDown, Paperclip, MessageSquare, ListChecks, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { PriorityIcon } from "@/components/tasks/priority-icon";
import { AnchoredDropdown } from "@/components/common/anchored-dropdown";
import { descToText, checklistStats } from "@/lib/tasks/desc-text";
import { taskHref } from "@/lib/tasks/href";

const priorityRing: Record<string, string> = {
  URGENT: "ring-red-500/40",
  HIGH: "ring-amber-500/40",
  MEDIUM: "ring-sky-500/30",
  LOW: "ring-zinc-500/20",
};

const sourceLabel: Record<string, string> = {
  MANUAL: "Manual",
  JIRA: "", // Jira integration disabled — hide source label on legacy synced tasks
  LARK: "Lark",
  LINE: "LINE",
  AI_SUGGESTED: "AI",
  RECURRING: "Recurring",
};

function formatDue(due: Date) {
  const d = new Date(due);
  const now = new Date();
  const diffDays = Math.floor((d.getTime() - new Date(now.toDateString()).getTime()) / 86400000);
  if (diffDays === 0) return "วันนี้";
  if (diffDays === 1) return "พรุ่งนี้";
  if (diffDays === -1) return "เมื่อวาน";
  if (diffDays > 0 && diffDays <= 7) return `อีก ${diffDays} วัน`;
  if (diffDays < 0 && diffDays >= -7) return `${-diffDays} วันที่แล้ว`;
  return d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });
}

type TaskCardData = Task & {
  _count?: { attachments: number; comments: number };
  attachments?: Array<{ id: string; isImage: boolean; filename: string }>;
  project?: { slug: string } | null;
};

export function TaskCard({ task, canEdit = false, canDelete = false }: { task: TaskCardData; canEdit?: boolean; canDelete?: boolean }) {
  const [pending, start] = useTransition();
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [titleVal, setTitleVal] = useState(task.title);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const attachmentCount = task._count?.attachments ?? task.attachments?.length ?? 0;
  const commentCount = task._count?.comments ?? 0;
  const firstImage = task.attachments?.find((a) => a.isImage) ?? null;
  const showMenu = canEdit || canDelete;

  const handle = (status: "IN_PROGRESS" | "DONE" | "TODO") => {
    start(async () => {
      try {
        await updateTaskStatus(task.id, status);
        toast.success(status === "DONE" ? "งานเสร็จแล้ว" : "อัพเดทแล้ว", {
          icon: status === "DONE" ? "🎉" : undefined,
        });
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      }
    });
  };

  const saveTitle = () => {
    const clean = titleVal.trim();
    if (!clean) { toast.error("กรุณากรอกชื่องาน"); return; }
    if (clean === task.title) { setRenaming(false); return; }
    start(async () => {
      try {
        await updateTaskTitle(task.id, clean);
        toast.success("แก้ไขชื่องานแล้ว");
        setRenaming(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const handleDelete = () => {
    setMenuOpen(false);
    if (!confirm("ลบงานนี้หรือไม่? ลบแล้วไม่สามารถกู้คืนได้")) return;
    start(async () => {
      try {
        await deleteTask(task.id);
        toast.success("ลบแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const done = task.status === "DONE";
  const inProgress = task.status === "IN_PROGRESS";
  const overdue = task.dueDate && new Date(task.dueDate) < new Date() && !done;
  const description = descToText(task.description); // HTML/markdown → readable text
  const hasDescription = description.length > 0;
  const isLong = description.length > 120 || description.includes("\n");
  const { done: checkDone, total: checkTotal } = checklistStats(task.description);

  return (
    <div
      className={cn(
        "group relative rounded-lg border border-tint/10 bg-tint/[0.02] px-3 py-2.5 transition-colors hover:border-tint/20 hover:bg-tint/[0.04]",
        done && "opacity-50",
        inProgress && `ring-1 ${priorityRing[task.priority]}`,
      )}
    >
      <div className="flex items-center gap-3">
        {/* Checkbox + priority dot */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => handle(done ? "TODO" : "DONE")}
            disabled={pending}
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
              done
                ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                : "border-tint/20 hover:border-tint/50",
            )}
            aria-label={done ? "ยกเลิกเสร็จ" : "ทำเสร็จ"}
          >
            {done && <Check className="size-3" />}
          </button>
          <PriorityIcon priority={task.priority} />
        </div>

        {firstImage && (
          <Link
            href={taskHref(task.id, task.project?.slug)}
            className="hidden size-10 shrink-0 overflow-hidden rounded-md border border-tint/10 bg-tint/[0.02] sm:block"
            aria-label={firstImage.filename}
          >
            <img
              src={`/api/task-attachments/${firstImage.id}`}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          </Link>
        )}

        {/* Title + meta */}
        {renaming ? (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <input
              autoFocus
              value={titleVal}
              onChange={(e) => setTitleVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); saveTitle(); }
                if (e.key === "Escape") { setTitleVal(task.title); setRenaming(false); }
              }}
              maxLength={200}
              disabled={pending}
              className="min-w-0 flex-1 rounded-md border border-tint/20 bg-tint/5 px-2 py-1 text-sm font-medium text-foreground outline-none focus:border-tint/40"
            />
            <button type="button" onClick={saveTitle} disabled={pending} className="shrink-0 rounded-md bg-tint/10 px-2 py-1 text-xs font-medium hover:bg-tint/20">บันทึก</button>
            <button type="button" onClick={() => { setTitleVal(task.title); setRenaming(false); }} disabled={pending} className="shrink-0 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground">ยกเลิก</button>
          </div>
        ) : (
        <Link href={taskHref(task.id, task.project?.slug)} className="min-w-0 flex-1">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{task.code ?? `#${task.number}`}</span>
            <span className={cn("truncate text-sm font-medium", done && "line-through")}>
              {task.title}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
            {sourceLabel[task.source] && <span className="truncate">{sourceLabel[task.source]}</span>}
            {task.dueDate && (
              <>
                {sourceLabel[task.source] && <span className="text-muted-foreground/50">·</span>}
                <span className={cn("flex items-center gap-1 whitespace-nowrap", overdue && "text-red-600 dark:text-red-400")}>
                  <Clock className="size-3" />
                  {formatDue(task.dueDate)}
                </span>
              </>
            )}
            {task.estimatedMinutes && (
              <>
                <span className="text-muted-foreground/50">·</span>
                <span className="whitespace-nowrap">{task.estimatedMinutes}m</span>
              </>
            )}
            {inProgress && (
              <>
                <span className="text-muted-foreground/50">·</span>
                <span className="font-medium text-amber-600 dark:text-amber-400">กำลังทำ</span>
              </>
            )}
            {attachmentCount > 0 && (
              <>
                <span className="text-muted-foreground/50">·</span>
                <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
                  <Paperclip className="size-3" />
                  {attachmentCount}
                </span>
              </>
            )}
            {commentCount > 0 && (
              <>
                <span className="text-muted-foreground/50">·</span>
                <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
                  <MessageSquare className="size-3" />
                  {commentCount}
                </span>
              </>
            )}
            {checkTotal > 0 && (
              <>
                <span className="text-muted-foreground/50">·</span>
                <span className={cn("inline-flex items-center gap-0.5 whitespace-nowrap", checkDone === checkTotal ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")} title="เช็คลิสต์ในงาน">
                  <ListChecks className="size-3" />
                  {checkDone}/{checkTotal}
                </span>
              </>
            )}
          </div>
        </Link>
        )}

        {/* Expand description toggle */}
        {hasDescription && isLong && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "ย่อรายละเอียด" : "ดูรายละเอียด"}
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-tint/5 hover:text-foreground"
          >
            <ChevronDown
              className={cn("size-4 transition-transform", expanded && "rotate-180")}
            />
          </button>
        )}

        {/* Quick action — icon only */}
        {!done && (
          <button
            onClick={(e) => {
              e.preventDefault();
              handle(inProgress ? "TODO" : "IN_PROGRESS");
            }}
            disabled={pending}
            title={inProgress ? "พัก" : "เริ่มทำ"}
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-all hover:bg-tint/10 hover:text-foreground group-hover:opacity-100",
            )}
          >
            {inProgress ? <Pause className="size-4" /> : <Play className="size-4" />}
          </button>
        )}

        {/* Edit/Delete menu */}
        {showMenu && !renaming && (
          <>
            <button
              ref={menuBtnRef}
              type="button"
              onClick={(e) => { e.preventDefault(); setMenuOpen((v) => !v); }}
              disabled={pending}
              title="ตัวเลือก"
              aria-label="ตัวเลือกงาน"
              className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-all hover:bg-tint/10 hover:text-foreground group-hover:opacity-100 data-[open=true]:opacity-100"
              data-open={menuOpen}
            >
              <MoreVertical className="size-4" />
            </button>
            <AnchoredDropdown anchorRef={menuBtnRef} open={menuOpen} onClose={() => setMenuOpen(false)} align="right" className="p-1" minWidth={160}>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); setTitleVal(task.title); setRenaming(true); }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-foreground transition hover:bg-tint/10"
                >
                  <Pencil className="size-4" /> แก้ไขชื่อ
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-red-600 transition hover:bg-red-500/10 dark:text-red-300"
                >
                  <Trash2 className="size-4" /> ลบงาน
                </button>
              )}
            </AnchoredDropdown>
          </>
        )}
      </div>

      {/* Description preview — HTML/markdown is converted to readable text (with
          ☑/☐ for checklist items). Collapsed = 1 line; expanded = full. */}
      {hasDescription && (
        <div className="mt-2 ml-11 border-l-2 border-tint/5 pl-3">
          <p className={cn("whitespace-pre-line text-xs leading-relaxed text-muted-foreground", !expanded && "line-clamp-1")}>{description}</p>
          {isLong && !expanded && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="mt-0.5 text-[11px] text-muted-foreground hover:text-foreground"
            >
              อ่านเพิ่ม →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function EmptyTasks({ label = "ยังไม่มีงาน" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-14 text-center">
      <CircleDashed className="size-8 text-muted-foreground" />
      <p className="mt-3 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
