"use client";

import type { Task } from "@prisma/client";
import Link from "next/link";
import { format, startOfWeek, addWeeks, differenceInCalendarDays } from "date-fns";
import { cn } from "@/lib/utils";
import { taskHref } from "@/lib/task-href";

const statusBar: Record<string, string> = {
  TODO: "bg-zinc-500/70",
  IN_PROGRESS: "bg-amber-500/80",
  BLOCKED: "bg-red-500/80",
  DONE: "bg-emerald-500/80",
  CANCELLED: "bg-muted/70",
};

function spanOf(t: Task) {
  const a = t.startedAt ?? t.createdAt;
  const b = t.completedAt ?? t.dueDate ?? a;
  return b >= a ? { start: a, end: b } : { start: b, end: a };
}

// Gantt-style timeline: one row per task, a bar spanning start→due across weeks.
export function TaskTimeline({ tasks }: { tasks: (Task & { project?: { slug: string } | null })[] }) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center text-sm text-muted-foreground">
        ยังไม่มีงานสำหรับแสดง timeline
      </div>
    );
  }

  const rows = tasks.map((t) => ({ t, ...spanOf(t) }));
  let min = rows[0].start;
  let max = rows[0].end;
  for (const r of rows) {
    if (r.start < min) min = r.start;
    if (r.end > max) max = r.end;
  }

  const rangeStart = startOfWeek(min, { weekStartsOn: 1 });
  const weeks = Math.max(1, Math.ceil((differenceInCalendarDays(max, rangeStart) + 1) / 7));
  const rangeEnd = addWeeks(rangeStart, weeks);
  const totalMs = rangeEnd.getTime() - rangeStart.getTime();
  const pct = (d: Date) => ((d.getTime() - rangeStart.getTime()) / totalMs) * 100;

  const LABEL_W = 200;
  const WEEK_PX = 80;
  const trackW = weeks * WEEK_PX;

  return (
    <div className="overflow-x-auto rounded-xl border border-tint/10 bg-tint/[0.02]">
      <div style={{ minWidth: LABEL_W + trackW }}>
        {/* Week header */}
        <div className="flex border-b border-tint/10">
          <div className="shrink-0 px-3 py-2 text-xs font-semibold text-muted-foreground" style={{ width: LABEL_W }}>
            งาน
          </div>
          <div className="relative h-8" style={{ width: trackW }}>
            {Array.from({ length: weeks }).map((_, i) => (
              <div
                key={i}
                className="absolute top-0 h-full border-l border-tint/5 px-1 py-2 text-[10px] text-muted-foreground"
                style={{ left: `${(i / weeks) * 100}%`, width: `${100 / weeks}%` }}
              >
                {format(addWeeks(rangeStart, i), "d MMM")}
              </div>
            ))}
          </div>
        </div>

        {/* Rows */}
        {rows.map(({ t, start, end }) => {
          const left = pct(start);
          const width = Math.max(1.5, pct(end) - left);
          return (
            <div key={t.id} className="flex items-center border-b border-tint/5 last:border-0">
              <Link
                href={taskHref(t.id, t.project?.slug)}
                className="shrink-0 truncate px-3 py-2 text-xs text-muted-foreground hover:text-foreground"
                style={{ width: LABEL_W }}
                title={t.title}
              >
                {t.title}
              </Link>
              <div className="relative h-9" style={{ width: trackW }}>
                {/* week gridlines */}
                {Array.from({ length: weeks }).map((_, i) => (
                  <div
                    key={i}
                    className="absolute top-0 h-full border-l border-tint/5"
                    style={{ left: `${(i / weeks) * 100}%` }}
                  />
                ))}
                <div
                  className={cn(
                    "absolute top-2 flex h-5 items-center overflow-hidden rounded px-1.5",
                    statusBar[t.status] ?? "bg-zinc-500/70",
                  )}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  title={`${t.title} · ${format(start, "d MMM")} – ${format(end, "d MMM")}`}
                >
                  <span className="truncate text-[9px] font-medium text-black/80">{t.title}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
