"use client";

import type { Task } from "@prisma/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Clock, MessageSquare, Paperclip } from "lucide-react";
import { cn, formatThaiDateShort } from "@/lib/utils";
import type { BoardColumn } from "@/lib/projects/boards";
import { PriorityIcon } from "@/components/tasks/priority-icon";
import { descToText } from "@/lib/tasks/desc-text";

type Person = { id: string; name: string | null; image: string | null; position?: string | null };
export type HoverTask = Task & {
  assignee?: Person | null;
  assignees?: Person[];
  _count?: { attachments: number; comments: number };
};

const PRIORITY_LABEL: Record<string, string> = { URGENT: "เร่งด่วน", HIGH: "สูง", MEDIUM: "ปานกลาง", LOW: "ต่ำ" };
const STATUS_LABEL: Record<string, string> = { TODO: "รอทำ", IN_PROGRESS: "กำลังทำ", BLOCKED: "ติดขัด", DONE: "เสร็จ", CANCELLED: "ยกเลิก" };

// Floating detail card shown on board-card hover (follows the cursor, clamped to
// the viewport). `columns` is optional — used to show the workflow-stage label.
export function TaskHoverCard({ t, x, y, columns }: { t: HoverTask; x: number; y: number; columns?: BoardColumn[] }) {
  const W = 300;
  const left = typeof window !== "undefined" ? Math.min(x + 16, window.innerWidth - W - 12) : x + 16;
  const top = typeof window !== "undefined" ? Math.min(y + 16, window.innerHeight - 220) : y + 16;
  const due = t.dueDate ? new Date(t.dueDate) : null;
  const overdue = due && due.getTime() < Date.now() && t.status !== "DONE" && t.status !== "CANCELLED";
  const stageLabel = columns?.find((c) => c.id === t.stage)?.label ?? t.stage;
  const desc = descToText(t.description);
  return (
    <div className="pointer-events-none fixed z-50 w-[300px] rounded-xl border border-tint/15 bg-card/95 p-3 shadow-2xl backdrop-blur" style={{ left, top }}>
      <div className="mb-1.5 flex items-center gap-1.5">
        <PriorityIcon priority={t.priority} />
        <span className="font-mono text-[10px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
        <span className="ml-auto rounded-full bg-tint/10 px-1.5 py-0.5 text-[9px] text-muted-foreground">ความสำคัญ {PRIORITY_LABEL[t.priority] ?? t.priority}</span>
      </div>
      <p className={cn("text-sm font-semibold leading-snug text-foreground", t.status === "DONE" && "line-through")}>{t.title}</p>
      {desc && <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-muted-foreground">{desc}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="rounded-md border border-tint/10 bg-tint/5 px-1.5 py-0.5 text-muted-foreground">{STATUS_LABEL[t.status] ?? t.status}</span>
        {stageLabel && <span className="rounded-md border border-sky-500/20 bg-sky-500/10 px-1.5 py-0.5 text-sky-700 dark:text-sky-200">{stageLabel}</span>}
        <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5", due ? (overdue ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200" : "border-tint/10 bg-tint/5 text-muted-foreground") : "border-tint/10 bg-tint/5 text-muted-foreground")}>
          <Clock className="size-2.5" /> {due ? `กำหนดส่ง ${formatThaiDateShort(due)}` : "ไม่มีกำหนดส่ง"}
        </span>
      </div>
      {(() => {
        // ระยะเวลาทำงาน — มีประโยชน์โดยเฉพาะบน timeline
        const start = t.startedAt ? new Date(t.startedAt) : new Date(t.createdAt);
        const day = (a: number, b: number) => Math.max(0, Math.ceil((a - b) / 86400000));
        let label: string | null = null;
        if (t.status === "DONE" && t.completedAt) {
          const d = day(new Date(t.completedAt).getTime(), start.getTime());
          label = `ใช้เวลาทำ ${d === 0 ? "ภายในวันเดียว" : `${d} วัน`}`;
        } else if (t.status !== "CANCELLED") {
          const d = day(Date.now(), start.getTime());
          label = d === 0 ? "เริ่มวันนี้" : `ทำมาแล้ว ${d} วัน`;
        }
        const est = t.estimatedMinutes;
        const estLabel = est ? (est >= 60 ? `${(est / 60).toFixed(est % 60 ? 1 : 0)}ชม.` : `${est}น.`) : null;
        return label ? (
          <div className="mt-1.5 text-[10px] text-muted-foreground">
            <span className="text-muted-foreground">{label}</span>
            <span className="text-muted-foreground"> · เริ่ม {formatThaiDateShort(start)}</span>
            {estLabel && <span className="text-muted-foreground"> · ประเมิน {estLabel}</span>}
          </div>
        ) : null;
      })()}
      {(() => {
        const people = (t.assignees && t.assignees.length > 0) ? t.assignees : (t.assignee ? [t.assignee] : []);
        const hasCounts = !!t._count && (t._count.comments > 0 || t._count.attachments > 0);
        if (people.length === 0 && !hasCounts) return null;
        return (
          <div className="mt-2.5 flex items-center gap-2 border-t border-tint/10 pt-2">
            {people.length > 0 && (
              <div className="flex min-w-0 items-center gap-1.5">
                <div className="flex -space-x-1.5">
                  {people.slice(0, 4).map((p) => (
                    <Avatar key={p.id} className="size-5 border border-border" title={`${p.name ?? "ไม่ระบุ"}${p.position ? ` · ${p.position}` : ""}`}>
                      {p.image && <AvatarImage src={p.image} />}
                      <AvatarFallback className="bg-muted text-[8px]">{p.name?.[0] ?? "?"}</AvatarFallback>
                    </Avatar>
                  ))}
                </div>
                <span className="truncate text-[11px] text-muted-foreground">
                  {people.length === 1
                    ? `${people[0].name ?? "ไม่ระบุ"}${people[0].position ? ` · ${people[0].position}` : ""}`
                    : `${people.length} คน`}
                </span>
              </div>
            )}
            {hasCounts && (
              <div className="ml-auto flex shrink-0 items-center gap-2 text-[10px] text-muted-foreground">
                {t._count!.comments > 0 && <span className="inline-flex items-center gap-0.5"><MessageSquare className="size-2.5" /> {t._count!.comments}</span>}
                {t._count!.attachments > 0 && <span className="inline-flex items-center gap-0.5"><Paperclip className="size-2.5" /> {t._count!.attachments}</span>}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
