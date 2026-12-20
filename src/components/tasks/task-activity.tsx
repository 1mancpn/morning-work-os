"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, History, Clock, Trash2, Plus, Activity, MoveRight, CheckCircle2, Users, Flag, Pencil, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TaskCommentSection, type CommentData } from "@/components/tasks/task-comment-section";
import type { MentionPerson } from "@/components/common/mention-textarea";
import { addTaskWorklog, deleteTaskWorklog } from "@/lib/actions/tasks";
import { formatThaiDateShort, formatTime, cn } from "@/lib/utils";
import { toast } from "sonner";

export type HistoryItem = { id: string; text: string; who: string; at: string; action?: string };

// Color + icon for an activity entry, by audit action (or "worklog").
function toneFor(action?: string): { dot: string; text: string; Icon: typeof Plus } {
  if (action === "task.create") return { dot: "bg-emerald-400", text: "text-emerald-700 dark:text-emerald-200", Icon: Plus };
  if (action === "task.delete") return { dot: "bg-red-400", text: "text-red-700 dark:text-red-200", Icon: Trash2 };
  if (action === "task.stage") return { dot: "bg-sky-400", text: "text-sky-700 dark:text-sky-200", Icon: MoveRight };
  if (action === "task.assignees") return { dot: "bg-violet-400", text: "text-violet-700 dark:text-violet-200", Icon: Users };
  if (action === "task.board") return { dot: "bg-sky-400", text: "text-sky-700 dark:text-sky-200", Icon: LayoutGrid };
  if (action === "task.priority") return { dot: "bg-amber-400", text: "text-amber-700 dark:text-amber-200", Icon: Flag };
  if (action === "task.due") return { dot: "bg-cyan-400", text: "text-cyan-700 dark:text-cyan-200", Icon: Clock };
  if (action === "task.description") return { dot: "bg-zinc-400", text: "text-foreground", Icon: Pencil };
  if (action === "worklog") return { dot: "bg-teal-400", text: "text-teal-700 dark:text-teal-200", Icon: Clock };
  if (action === "task.status.DONE") return { dot: "bg-emerald-400", text: "text-emerald-700 dark:text-emerald-200", Icon: CheckCircle2 };
  if (action === "task.status.CANCELLED") return { dot: "bg-zinc-500", text: "text-muted-foreground", Icon: Activity };
  if (action?.startsWith("task.status.")) return { dot: "bg-amber-400", text: "text-amber-700 dark:text-amber-200", Icon: Activity };
  return { dot: "bg-zinc-600", text: "text-foreground", Icon: Activity };
}
export type WorklogItem = { id: string; minutes: number; note: string | null; who: string; at: string; canDelete: boolean };

function fmtMins(m: number) {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return [h ? `${h}ชม.` : "", mm ? `${mm}น.` : ""].filter(Boolean).join(" ") || "0น.";
}

export function TaskActivity({
  taskId,
  canLog,
  comments,
  history,
  worklogs,
  people = [],
}: {
  taskId: string;
  canLog: boolean;
  comments: CommentData[];
  history: HistoryItem[];
  worklogs: WorklogItem[];
  people?: MentionPerson[];
}) {
  const [tab, setTab] = useState<"all" | "comments" | "history" | "worklog">("comments");
  const [mins, setMins] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const totalMins = worklogs.reduce((s, w) => s + w.minutes, 0);

  const addLog = () => {
    const m = parseInt(mins, 10);
    if (!m || m <= 0) { toast.error("กรอกเวลาเป็นนาที"); return; }
    start(async () => {
      try {
        await addTaskWorklog(taskId, m, note || null);
        setMins(""); setNote("");
        toast.success("บันทึกเวลาแล้ว");
        router.refresh();
      } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };
  const delLog = (id: string) => {
    start(async () => {
      try { await deleteTaskWorklog(id); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  // Merged "all" feed (history + worklog summaries), newest first. Comments live in their own tab.
  const allFeed = [
    ...history.map((h) => ({ kind: "history" as const, at: h.at, text: h.text, who: h.who, action: h.action })),
    ...worklogs.map((w) => ({ kind: "worklog" as const, at: w.at, text: `บันทึกเวลา ${fmtMins(w.minutes)}${w.note ? ` — ${w.note}` : ""}`, who: w.who, action: "worklog" })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const TABS = [
    { key: "all", label: "ทั้งหมด", icon: Activity },
    { key: "comments", label: "ความคิดเห็น", icon: MessageSquare, count: comments.length },
    { key: "history", label: "ประวัติ", icon: History, count: history.length },
    { key: "worklog", label: "Work log", icon: Clock, count: worklogs.length },
  ] as const;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5 border-b border-tint/10 pb-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors", tab === t.key ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground")}
          >
            <t.icon className="size-3.5" /> {t.label}
            {"count" in t && t.count > 0 && <span className="rounded-full bg-tint/10 px-1.5 text-[10px] tabular-nums text-muted-foreground">{t.count}</span>}
          </button>
        ))}
      </div>

      {tab === "comments" ? (
        <TaskCommentSection taskId={taskId} comments={comments} people={people} />
      ) : tab === "worklog" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-lg border border-tint/10 bg-tint/[0.02] px-3 py-2 text-sm">
            <span className="text-muted-foreground">รวมเวลาที่บันทึก</span>
            <span className="font-semibold text-foreground">{fmtMins(totalMins)}</span>
          </div>
          {canLog && (
            <div className="flex flex-wrap items-center gap-2">
              <Input value={mins} onChange={(e) => setMins(e.target.value.replace(/[^0-9]/g, ""))} placeholder="นาที" className="h-9 w-24" inputMode="numeric" />
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ทำอะไร (ไม่บังคับ)" className="h-9 flex-1" />
              <Button type="button" size="sm" className="gap-1" onClick={addLog} disabled={pending}><Plus className="size-4" /> บันทึก</Button>
            </div>
          )}
          {worklogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">ยังไม่มีการบันทึกเวลา</p>
          ) : (
            <div className="space-y-1.5">
              {worklogs.map((w) => (
                <div key={w.id} className="group flex items-center gap-3 rounded-lg border border-tint/10 bg-tint/[0.02] px-3 py-2 text-sm">
                  <span className="w-16 shrink-0 font-semibold text-emerald-600 dark:text-emerald-300">{fmtMins(w.minutes)}</span>
                  <span className="min-w-0 flex-1 truncate text-foreground">{w.note || <span className="text-muted-foreground">—</span>}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{w.who} · {formatThaiDateShort(w.at)}</span>
                  {w.canDelete && (
                    <button type="button" onClick={() => delLog(w.id)} className="shrink-0 text-muted-foreground opacity-0 transition hover:text-red-600 dark:text-red-400 group-hover:opacity-100" aria-label="ลบ"><Trash2 className="size-3.5" /></button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === "history" ? (
        history.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">ยังไม่มีประวัติ</p>
        ) : (
          <Feed items={history.map((h) => ({ at: h.at, text: h.text, who: h.who, action: h.action }))} />
        )
      ) : (
        allFeed.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">ยังไม่มีกิจกรรม</p>
        ) : (
          <Feed items={allFeed} />
        )
      )}
    </div>
  );
}

// Pill colour for a status / board-column label (by keyword).
function statusPill(label: string): string {
  const s = label.toLowerCase();
  if (/(^|\s|·)(done|เสร็จ|deploy to prod|deploy prod)/.test(s)) return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200";
  if (/cancel|ยกเลิก/.test(s)) return "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground";
  if (/defect|block|ติดขัด|bug/.test(s)) return "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200";
  if (/in progress|กำลังทำ|testing|uat|in review/.test(s)) return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200";
  if (/review|ready|test|deploy/.test(s)) return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200";
  if (/todo|รอ|next|plan/.test(s)) return "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground";
  return "border-tint/15 bg-tint/5 text-foreground";
}

function StatusPill({ label }: { label: string }) {
  return <span className={cn("inline-block rounded px-1.5 py-0.5 text-[11px] font-medium", statusPill(label))}>{label}</span>;
}

// Render a history line, colouring any status/column names by their status colour.
function HistoryText({ text }: { text: string }) {
  const prefixes = ["ย้ายคอลัมน์ ", "ย้ายไปคอลัมน์ ", "เปลี่ยนสถานะ "];
  let verb = "";
  let rest = text;
  for (const pre of prefixes) {
    if (text.startsWith(pre)) { verb = pre.trim(); rest = text.slice(pre.length); break; }
  }
  if (!verb) return <span className="font-medium text-foreground">{text}</span>;
  if (rest.includes("→")) {
    const [src, dst] = rest.split("→").map((s) => s.trim());
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <span className="text-muted-foreground">{verb}</span>
        {src && <StatusPill label={src} />}
        <span className="text-muted-foreground">→</span>
        {dst && <StatusPill label={dst} />}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className="text-muted-foreground">{verb}</span>
      {rest && <StatusPill label={rest} />}
    </span>
  );
}

function Feed({ items }: { items: { at: string; text: string; who: string; action?: string }[] }) {
  return (
    <div className="relative space-y-1">
      {/* timeline rail — centered under the size-6 icon (px-2 left + 12px = 20px) */}
      <span className="absolute bottom-5 left-[19px] top-5 w-px bg-tint/10" aria-hidden />
      {items.map((it, i) => {
        const tone = toneFor(it.action);
        return (
          <div key={i} className="relative flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-tint/[0.03]">
            <span className={cn("z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-card ring-1 ring-tint/10", tone.text)}>
              <tone.Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <HistoryText text={it.text} />
              <span className="ml-2 text-xs text-muted-foreground">{it.who} · {formatThaiDateShort(it.at)} {formatTime(it.at)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
