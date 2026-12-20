"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import type { Task } from "@prisma/client";
import {
  format,
  startOfDay,
  addDays,
  startOfWeek,
  addWeeks,
  startOfMonth,
  endOfMonth,
  addMonths,
  startOfYear,
  addYears,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  eachDayOfInterval,
  isSameDay,
  isSameMonth,
} from "date-fns";

type Scale = "day" | "week" | "month" | "year";

function buildAxis(min: Date, max: Date, scale: Scale) {
  if (scale === "day") {
    const start = startOfDay(min);
    const units = Math.max(1, differenceInCalendarDays(max, start) + 1);
    return { start, end: addDays(start, units), units, unitPx: 46, label: (i: number) => format(addDays(start, i), "d MMM") };
  }
  if (scale === "month") {
    const start = startOfMonth(min);
    const units = Math.max(1, differenceInCalendarMonths(max, start) + 1);
    return { start, end: addMonths(start, units), units, unitPx: 110, label: (i: number) => format(addMonths(start, i), "MMM yy") };
  }
  if (scale === "year") {
    const start = startOfYear(min);
    const units = Math.max(1, max.getFullYear() - start.getFullYear() + 1);
    return { start, end: addYears(start, units), units, unitPx: 120, label: (i: number) => format(addYears(start, i), "yyyy") };
  }
  // week
  const start = startOfWeek(min, { weekStartsOn: 1 });
  const units = Math.max(1, Math.ceil((differenceInCalendarDays(max, start) + 1) / 7));
  return { start, end: addWeeks(start, units), units, unitPx: 104, label: (i: number) => format(addWeeks(start, i), "d MMM") };
}
import { ChevronLeft, ChevronRight, GanttChartSquare, CalendarDays } from "lucide-react";
import { TaskQuickView } from "@/components/tasks/task-quick-view";
import { TaskHoverCard } from "@/components/tasks/task-hover-card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const STATUSES = [
  { key: "TODO", label: "To Do", bar: "bg-zinc-500/70", dot: "bg-zinc-400" },
  { key: "IN_PROGRESS", label: "In Progress", bar: "bg-amber-500/80", dot: "bg-amber-400" },
  { key: "BLOCKED", label: "Blocked", bar: "bg-red-500/80", dot: "bg-red-400" },
  { key: "DONE", label: "Done", bar: "bg-emerald-500/80", dot: "bg-emerald-400" },
  { key: "CANCELLED", label: "Cancelled", bar: "bg-muted/70", dot: "bg-zinc-600" },
];
const barOf = (s: string) => STATUSES.find((x) => x.key === s)?.bar ?? "bg-zinc-500/70";
const dotOf = (s: string) => STATUSES.find((x) => x.key === s)?.dot ?? "bg-zinc-400";

function spanOf(t: Task) {
  const a = t.startedAt ?? t.createdAt;
  const b = t.completedAt ?? t.dueDate ?? a;
  return b >= a ? { start: a, end: b } : { start: b, end: a };
}

type Mode = "gantt" | "calendar";
type BoardFilter = string; // "ALL" | "NONE" | board key

export function TimelineView({ tasks, boards = [] }: { tasks: Task[]; boards?: { key: string; label: string }[] }) {
  const [mode, setMode] = useState<Mode>("gantt");
  const [boardFilter, setBoardFilter] = useState<BoardFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [scale, setScale] = useState<Scale>("week");
  const [calView, setCalView] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState<Date>(() => new Date());
  const [quickId, setQuickId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ t: Task; x: number; y: number } | null>(null);

  const filtered = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (boardFilter === "ALL" || (boardFilter === "NONE" ? !t.board : t.board === boardFilter)) &&
          (statusFilter === "ALL" || t.status === statusFilter),
      ),
    [tasks, boardFilter, statusFilter],
  );

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-tint/10 bg-tint/5 p-0.5">
          <ModeBtn active={mode === "gantt"} onClick={() => setMode("gantt")} icon={GanttChartSquare} label="Timeline" />
          <ModeBtn active={mode === "calendar"} onClick={() => setMode("calendar")} icon={CalendarDays} label="ปฏิทิน" />
        </div>

        <Select value={boardFilter} onValueChange={(v) => setBoardFilter(v as BoardFilter)}>
          <SelectTrigger size="sm" className="h-8 bg-tint/5 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">ทุกบอร์ด</SelectItem>
            <SelectItem value="NONE">ไม่มีบอร์ด</SelectItem>
            {boards.map((b) => (
              <SelectItem key={b.key} value={b.key}>{b.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger size="sm" className="h-8 bg-tint/5 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">ทุกสถานะ</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {mode === "gantt" && (
          <Select value={scale} onValueChange={(v) => setScale(v as Scale)}>
            <SelectTrigger size="sm" className="h-8 bg-tint/5 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="day">รายวัน</SelectItem>
              <SelectItem value="week">รายสัปดาห์</SelectItem>
              <SelectItem value="month">รายเดือน</SelectItem>
              <SelectItem value="year">รายปี</SelectItem>
            </SelectContent>
          </Select>
        )}

        {mode === "calendar" && (
          <div className="flex rounded-lg border border-tint/10 bg-tint/5 p-0.5">
            <button type="button" onClick={() => setCalView("month")} className={cn("rounded-md px-2.5 py-1 text-xs transition", calView === "month" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>เดือน</button>
            <button type="button" onClick={() => setCalView("week")} className={cn("rounded-md px-2.5 py-1 text-xs transition", calView === "week" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>สัปดาห์</button>
          </div>
        )}

        <span className="ml-auto text-xs text-muted-foreground">{filtered.length} งาน</span>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
        {STATUSES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", s.dot)} /> {s.label}
          </span>
        ))}
      </div>

      {mode === "gantt" ? (
        <Gantt tasks={filtered} scale={scale} onOpen={setQuickId} onHover={setHover} />
      ) : (
        <Calendar
          tasks={filtered}
          view={calView}
          anchor={anchor}
          onPrev={() => setAnchor((d) => (calView === "month" ? addMonths(d, -1) : addWeeks(d, -1)))}
          onNext={() => setAnchor((d) => (calView === "month" ? addMonths(d, 1) : addWeeks(d, 1)))}
          onToday={() => setAnchor(new Date())}
          onOpen={setQuickId}
        />
      )}

      {/* Hover detail (gantt) — same rich card as the boards */}
      {hover && <TaskHoverCard t={hover.t} x={hover.x} y={hover.y} />}

      <TaskQuickView taskId={quickId} open={quickId !== null} onOpenChange={(o) => { if (!o) setQuickId(null); }} />
    </div>
  );
}

function ModeBtn({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: React.ElementType; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition",
        active ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="size-3.5" /> {label}
    </button>
  );
}

function Gantt({
  tasks,
  scale,
  onOpen,
  onHover,
}: {
  tasks: Task[];
  scale: Scale;
  onOpen: (id: string) => void;
  onHover: (h: { t: Task; x: number; y: number } | null) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const rows = useMemo(
    () => tasks.map((t) => ({ t, ...spanOf(t) })).sort((a, b) => a.start.getTime() - b.start.getTime()),
    [tasks],
  );
  const { axis, todayPct, trackW } = useMemo(() => {
    if (rows.length === 0) return { axis: null as ReturnType<typeof buildAxis> | null, todayPct: null as number | null, trackW: 0 };
    let min = rows[0].start;
    let max = rows[0].end;
    for (const r of rows) {
      if (r.start < min) min = r.start;
      if (r.end > max) max = r.end;
      // ขยายเส้นเวลาให้ครอบคลุมวันกำหนดส่งที่ไกลสุด (ดูงานล่วงหน้าได้)
      if (r.t.dueDate) { const d = new Date(r.t.dueDate); if (d > max) max = d; }
    }
    // เผื่อให้เห็น "วันนี้" และพื้นที่ล่วงหน้าเสมอ แม้งานทั้งหมดจะอยู่ในอดีต
    const todayEnd = new Date();
    if (todayEnd > max) max = todayEnd;
    max = addDays(max, 2);
    const ax = buildAxis(min, max, scale);
    const totalMs = ax.end.getTime() - ax.start.getTime();
    const now = new Date();
    const tp = now >= ax.start && now <= ax.end ? ((now.getTime() - ax.start.getTime()) / totalMs) * 100 : null;
    return { axis: ax, todayPct: tp, trackW: ax.units * ax.unitPx };
  }, [rows, scale]);

  // Always open focused on today (or near the start of the range).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || todayPct == null) return;
    el.scrollLeft = Math.max(0, (todayPct / 100) * trackW - 40);
  }, [todayPct, trackW]);

  if (tasks.length === 0 || !axis) {
    return <Empty />;
  }
  const rangeStart = axis.start;
  const rangeEnd = axis.end;
  const units = axis.units;
  const totalMs = rangeEnd.getTime() - rangeStart.getTime();
  const pct = (d: Date) => ((d.getTime() - rangeStart.getTime()) / totalMs) * 100;
  const now = new Date();

  const LABEL_W = 220;

  return (
    <div ref={scrollRef} className="overflow-x-auto rounded-xl border border-tint/10 bg-tint/[0.02]">
      <div style={{ minWidth: LABEL_W + trackW }}>
        <div className="sticky top-0 z-10 flex border-b border-tint/10 bg-card/70 backdrop-blur">
          <div className="sticky left-0 z-20 shrink-0 border-r border-tint/10 bg-card px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground" style={{ width: LABEL_W }}>งาน</div>
          <div className="relative h-9" style={{ width: trackW }}>
            {Array.from({ length: units }).map((_, i) => (
              <div key={i} className="absolute top-0 flex h-full items-center border-l border-tint/10 pl-1.5 text-[11px] font-medium text-muted-foreground" style={{ left: `${(i / units) * 100}%` }}>
                {axis.label(i)}
              </div>
            ))}
            {todayPct != null && (
              <div className="absolute top-0 flex h-full items-center" style={{ left: `${todayPct}%` }}>
                <span className="-ml-3 rounded-full bg-sky-500/90 px-1.5 py-0.5 text-[9px] font-semibold text-white">วันนี้</span>
              </div>
            )}
          </div>
        </div>

        {rows.map(({ t, start, end }, idx) => {
          const left = pct(start);
          const width = Math.max(1.5, pct(end) - left);
          const durDays = differenceInCalendarDays(end, start) + 1;
          const isActive = t.status === "IN_PROGRESS";
          const isDone = t.status === "DONE";
          // เวลาที่ใช้ไป / ความคืบหน้า: งานเสร็จ = เวลาที่ใช้จริง, กำลังทำ = ผ่านมาแล้วกี่วันจากแผน
          const elapsed = isActive ? Math.min(durDays, Math.max(0, differenceInCalendarDays(now, start) + 1)) : durDays;
          const progPct = durDays > 0 ? Math.min(100, Math.round((elapsed / durDays) * 100)) : 0;
          const durLabel = isDone ? `ใช้เวลา ${durDays} วัน` : isActive ? `ทำมา ${elapsed}/${durDays} วัน` : `แผน ${durDays} วัน`;
          return (
            <div key={t.id} className={cn("flex items-center border-b border-tint/5 last:border-0", idx % 2 && "bg-tint/[0.015]")}>
              <button
                type="button"
                onClick={() => onOpen(t.id)}
                onMouseEnter={(e) => onHover({ t, x: e.clientX, y: e.clientY })}
                onMouseMove={(e) => onHover({ t, x: e.clientX, y: e.clientY })}
                onMouseLeave={() => onHover(null)}
                className="sticky left-0 z-10 flex shrink-0 flex-col gap-0.5 border-r border-tint/10 bg-card px-3 py-2 text-left transition hover:bg-card"
                style={{ width: LABEL_W }}
                title={t.title}
              >
                <span className="flex items-center gap-2">
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
                  <span className="truncate text-[13px] text-foreground">{t.title}</span>
                </span>
                <span className={cn("text-[10px] tabular-nums", isActive ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground")}>{durLabel}</span>
              </button>
              <div className="relative h-11" style={{ width: trackW }}>
                {Array.from({ length: units }).map((_, i) => (
                  <div key={i} className="absolute top-0 h-full border-l border-tint/5" style={{ left: `${(i / units) * 100}%` }} />
                ))}
                {todayPct != null && (
                  <div className="absolute top-0 h-full w-px bg-sky-400/40" style={{ left: `${todayPct}%` }} />
                )}
                <button
                  type="button"
                  onClick={() => onOpen(t.id)}
                  onMouseEnter={(e) => onHover({ t, x: e.clientX, y: e.clientY })}
                  onMouseMove={(e) => onHover({ t, x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => onHover(null)}
                  className={cn("absolute top-1/2 flex h-6 -translate-y-1/2 items-center overflow-hidden rounded-md shadow-sm transition hover:brightness-110", barOf(t.status))}
                  style={{ left: `${left}%`, width: `${width}%` }}
                >
                  {/* ส่วนที่ยังไม่ถึง (สำหรับงานกำลังทำ) — ทำให้เห็นว่าทำถึงไหนแล้ว */}
                  {isActive && progPct < 100 && (
                    <span className="absolute inset-y-0 right-0 bg-card/45" style={{ width: `${100 - progPct}%` }} />
                  )}
                  {width > 6 && (
                    <span className="relative z-10 truncate px-2 text-[10px] font-semibold text-black/75">{t.code ?? t.title}</span>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Calendar({
  tasks,
  view,
  anchor,
  onPrev,
  onNext,
  onToday,
  onOpen,
}: {
  tasks: Task[];
  view: "month" | "week";
  anchor: Date;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onOpen: (id: string) => void;
}) {
  const today = new Date();
  const noDate = tasks.filter((t) => !t.dueDate).length;

  const days =
    view === "month"
      ? eachDayOfInterval({
          start: startOfWeek(startOfMonth(anchor), { weekStartsOn: 0 }),
          end: addWeeks(startOfWeek(endOfMonth(anchor), { weekStartsOn: 0 }), 1),
        }).slice(0, 42)
      : eachDayOfInterval({
          start: startOfWeek(anchor, { weekStartsOn: 0 }),
          end: addDays(startOfWeek(anchor, { weekStartsOn: 0 }), 6),
        });

  const headerLabel =
    view === "month"
      ? format(anchor, "MMMM yyyy")
      : (() => {
          const s = startOfWeek(anchor, { weekStartsOn: 0 });
          return `${format(s, "d MMM")} – ${format(addDays(s, 6), "d MMM yyyy")}`;
        })();

  const cellMin = view === "month" ? "min-h-[88px]" : "min-h-[440px]";
  const maxItems = view === "month" ? 4 : 30;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">{headerLabel}</h3>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onToday} className="rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-xs text-muted-foreground hover:bg-tint/10">วันนี้</button>
          <button type="button" onClick={onPrev} className="rounded-md border border-tint/10 bg-tint/5 p-1 text-muted-foreground hover:bg-tint/10"><ChevronLeft className="size-4" /></button>
          <button type="button" onClick={onNext} className="rounded-md border border-tint/10 bg-tint/5 p-1 text-muted-foreground hover:bg-tint/10"><ChevronRight className="size-4" /></button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-tint/10 bg-tint/10">
        {["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map((d) => (
          <div key={d} className="bg-card/60 py-1.5 text-center text-[11px] font-medium text-muted-foreground">{d}</div>
        ))}
        {days.map((day) => {
          const dayTasks = tasks.filter((t) => t.dueDate && isSameDay(t.dueDate, day));
          const dimmed = view === "month" && !isSameMonth(day, anchor);
          const isToday = isSameDay(day, today);
          return (
            <div key={day.toISOString()} className={cn(cellMin, "bg-card/40 p-1", dimmed && "opacity-40")}>
              <div className={cn("mb-1 text-right text-[10px]", isToday ? "font-bold text-sky-600 dark:text-sky-300" : "text-muted-foreground")}>
                {view === "week" ? format(day, "d MMM") : format(day, "d")}
              </div>
              <div className="space-y-0.5">
                {dayTasks.slice(0, maxItems).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onOpen(t.id)}
                    title={t.title}
                    className="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[10px] text-foreground hover:bg-tint/10"
                  >
                    <span className={cn("size-1.5 shrink-0 rounded-full", dotOf(t.status))} />
                    <span className="truncate">{t.title}</span>
                  </button>
                ))}
                {dayTasks.length > maxItems && <div className="px-1 text-[9px] text-muted-foreground">+{dayTasks.length - maxItems}</div>}
              </div>
            </div>
          );
        })}
      </div>
      {noDate > 0 && <p className="text-[11px] text-muted-foreground">* {noDate} งานไม่มีกำหนดส่ง (ไม่แสดงในปฏิทิน)</p>}
    </div>
  );
}

function Empty() {
  return (
    <div className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center text-sm text-muted-foreground">
      ไม่มีงานตามตัวกรองนี้
    </div>
  );
}
