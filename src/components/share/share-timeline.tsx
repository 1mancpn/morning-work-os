"use client";

import { useMemo, useRef, useEffect, useState } from "react";
import { format, startOfMonth, addMonths, differenceInCalendarMonths, differenceInCalendarDays } from "date-fns";
import { cn, formatThaiDateShort } from "@/lib/utils";
import { descToText } from "@/lib/tasks/desc-text";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Clock } from "lucide-react";
import type { ShareTask } from "@/components/share/share-types";

// Read-only Gantt for the public share page. No auth-gated popovers — customer-safe.
// Bar span = (startedAt ?? createdAt ?? dueDate) → (completedAt ?? dueDate ?? start).
// Bar color = sequence/milestone (see barClass); status is the dot beside each label.
const DOT: Record<string, string> = {
  TODO: "bg-zinc-400",
  IN_PROGRESS: "bg-sky-500",
  BLOCKED: "bg-red-500",
  DONE: "bg-emerald-500",
  CANCELLED: "bg-zinc-500",
};
const STATUS_LABEL: Record<string, string> = { TODO: "รอเริ่ม", IN_PROGRESS: "กำลังทำ", BLOCKED: "ติดปัญหา", DONE: "เสร็จแล้ว", CANCELLED: "ยกเลิก" };
const PRIORITY_LABEL: Record<string, string> = { URGENT: "เร่งด่วน", HIGH: "สูง", MEDIUM: "ปานกลาง", LOW: "ต่ำ" };
const STATUS_ORDER = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE", "CANCELLED"];
const MONTH_W = 300; // px per month — wider = longer, more readable bars

// Pending work gets a pretty cool→warm categorical sweep down the rows (status is shown
// by the dot beside each label instead). Full class strings so Tailwind keeps them.
// No red/green/amber here — those are reserved for status (blocked/done) + milestones,
// so a plain pending task never looks like a problem or a finished item.
const PALETTE = [
  "bg-gradient-to-r from-violet-400 to-violet-500",
  "bg-gradient-to-r from-blue-400 to-blue-500",
  "bg-gradient-to-r from-sky-400 to-sky-500",
  "bg-gradient-to-r from-cyan-400 to-cyan-500",
  "bg-gradient-to-r from-teal-400 to-teal-500",
  "bg-gradient-to-r from-indigo-400 to-indigo-500",
  "bg-gradient-to-r from-pink-400 to-pink-500",
  "bg-gradient-to-r from-fuchsia-400 to-fuchsia-500",
  "bg-gradient-to-r from-purple-400 to-purple-500",
  "bg-gradient-to-r from-blue-500 to-indigo-500",
];
// Bar fill: terminal statuses keep their semantic color; milestones get a signature color;
// everything else flows through the palette by row order.
function barClass(t: ShareTask, idx: number): string {
  if (t.status === "DONE") return "bg-gradient-to-r from-emerald-400 to-emerald-500";
  if (t.status === "BLOCKED") return "bg-gradient-to-r from-red-400 to-red-500";
  if (t.status === "CANCELLED") return "bg-zinc-300 dark:bg-zinc-600";
  if (/go[\s\-‑]?live|golive|ส่งมอบ/i.test(t.title)) return "bg-gradient-to-r from-emerald-500 to-green-600";
  if (/uat|ทดสอบ/i.test(t.title)) return "bg-gradient-to-r from-amber-400 to-orange-500";
  return PALETTE[idx % PALETTE.length];
}

function span(t: ShareTask): { start: Date; end: Date } | null {
  const a = t.startedAt ?? t.createdAt ?? t.dueDate;
  const b = t.completedAt ?? t.dueDate ?? a;
  if (!a || !b) return null;
  const s = new Date(a);
  const e = new Date(b);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return null;
  return e >= s ? { start: s, end: e } : { start: e, end: s };
}

type Hover = { t: ShareTask; start: Date; end: Date; x: number; y: number };

export function ShareTimeline({ tasks }: { tasks: ShareTask[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Hover | null>(null);

  const rows = useMemo(
    () =>
      tasks
        .map((t) => ({ t, sp: span(t) }))
        .filter((r): r is { t: ShareTask; sp: { start: Date; end: Date } } => r.sp !== null)
        .map((r) => ({ t: r.t, start: r.sp.start, end: r.sp.end }))
        .sort((a, b) => a.start.getTime() - b.start.getTime()),
    [tasks],
  );

  const geo = useMemo(() => {
    if (rows.length === 0) return null;
    let min = rows[0].start;
    let max = rows[0].end;
    for (const r of rows) {
      if (r.start < min) min = r.start;
      if (r.end > max) max = r.end;
    }
    const now = new Date();
    if (now > max) max = now;
    const start = startOfMonth(min);
    const months = Math.max(1, differenceInCalendarMonths(max, start) + 1);
    const end = addMonths(start, months);
    const totalMs = end.getTime() - start.getTime();
    const pct = (d: Date) => ((d.getTime() - start.getTime()) / totalMs) * 100;
    const todayPct = now >= start && now <= end ? pct(now) : null;
    return { start, months, pct, todayPct, unitPx: MONTH_W, trackW: months * MONTH_W };
  }, [rows]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !geo || geo.todayPct == null) return;
    el.scrollLeft = Math.max(0, (geo.todayPct / 100) * geo.trackW - 60);
  }, [geo]);

  if (rows.length === 0 || !geo) {
    return (
      <p className="rounded-xl border border-dashed border-tint/10 py-12 text-center text-sm text-muted-foreground">
        ยังไม่มีงานที่มีกำหนดเวลาให้แสดงบนไทม์ไลน์
      </p>
    );
  }

  const { start, months, pct, todayPct, trackW } = geo;
  const LABEL_W = 200;

  return (
    <>
      {/* Status legend — bar color shows sequence, the dot shows status */}
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[10px] text-muted-foreground">
        <span className="font-medium">สถานะงาน:</span>
        {STATUS_ORDER.filter((s) => rows.some((r) => r.t.status === s)).map((s) => (
          <span key={s} className="inline-flex items-center gap-1">
            <span className={cn("size-2 rounded-full ring-2 ring-background", DOT[s])} /> {STATUS_LABEL[s]}
          </span>
        ))}
      </div>
      <div ref={scrollRef} className="overflow-x-auto rounded-xl border border-tint/10 bg-tint/[0.02]">
        <div style={{ minWidth: LABEL_W + trackW }}>
          {/* Month axis */}
          <div className="sticky top-0 z-10 flex border-b border-tint/10 bg-card/70 backdrop-blur">
            <div className="sticky left-0 z-20 shrink-0 border-r border-tint/10 bg-card px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground" style={{ width: LABEL_W }}>
              งาน
            </div>
            <div className="relative h-9" style={{ width: trackW }}>
              {Array.from({ length: months }).map((_, i) => (
                <div key={i} className="absolute top-0 flex h-full items-center border-l border-tint/10 pl-1.5 text-[11px] font-medium text-muted-foreground" style={{ left: `${(i / months) * 100}%` }}>
                  {format(addMonths(start, i), "MMM yy")}
                </div>
              ))}
              {todayPct != null && (
                <div className="absolute top-0 flex h-full items-center" style={{ left: `${todayPct}%` }}>
                  <span className="-ml-3 rounded-full bg-sky-500/90 px-1.5 py-0.5 text-[9px] font-semibold text-white">วันนี้</span>
                </div>
              )}
            </div>
          </div>

          {/* Rows */}
          {rows.map(({ t, start: s, end: e }, idx) => {
            const left = pct(s);
            const width = Math.max(1.5, pct(e) - left);
            const durDays = differenceInCalendarDays(e, s) + 1;
            const enter = (ev: React.MouseEvent) => setHover({ t, start: s, end: e, x: ev.clientX, y: ev.clientY });
            return (
              <div
                key={t.id}
                className={cn("flex items-center border-b border-tint/5 last:border-0", idx % 2 && "bg-tint/[0.015]")}
                onMouseEnter={enter}
                onMouseMove={enter}
                onMouseLeave={() => setHover(null)}
              >
                <div className="sticky left-0 z-10 flex shrink-0 flex-col gap-0.5 border-r border-tint/10 bg-card px-3 py-2 text-left" style={{ width: LABEL_W }} title={t.title}>
                  <span className="flex items-center gap-2">
                    <span className={cn("size-2 shrink-0 rounded-full ring-2 ring-background", DOT[t.status] ?? DOT.TODO)} title={STATUS_LABEL[t.status] ?? t.status} />
                    {t.code && <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{t.code}</span>}
                    <span className="truncate text-[13px] text-foreground">{t.title}</span>
                  </span>
                  <span className="text-[10px] tabular-nums text-muted-foreground">
                    {formatThaiDateShort(s)} – {formatThaiDateShort(e)} · {durDays} วัน
                  </span>
                </div>
                <div className="relative h-14" style={{ width: trackW }}>
                  {Array.from({ length: months }).map((_, i) => (
                    <div key={i} className="absolute top-0 h-full border-l border-tint/5" style={{ left: `${(i / months) * 100}%` }} />
                  ))}
                  {todayPct != null && <div className="absolute top-0 h-full w-px bg-sky-400/40" style={{ left: `${todayPct}%` }} />}
                  <div
                    className={cn(
                      "group absolute top-1/2 flex h-9 min-w-[14px] -translate-y-1/2 items-center overflow-hidden rounded-xl shadow-sm ring-1 ring-inset ring-black/10 transition hover:shadow-md hover:brightness-105",
                      barClass(t, idx),
                    )}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    {/* subtle glossy highlight for depth */}
                    <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/25" />
                    {width > 5 && (
                      <span className="relative z-10 truncate px-2.5 text-[11px] font-semibold text-white/95 [text-shadow:0_1px_1px_rgb(0_0_0/0.4)]">
                        {t.title}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {hover && <HoverCard h={hover} />}
    </>
  );
}

// Floating detail card that follows the cursor (clamped to viewport). Pure render.
function HoverCard({ h }: { h: Hover }) {
  const { t, start, end, x, y } = h;
  const W = 300;
  const left = typeof window !== "undefined" ? Math.min(x + 16, window.innerWidth - W - 12) : x + 16;
  const top = typeof window !== "undefined" ? Math.min(y + 16, window.innerHeight - 200) : y + 16;
  const durDays = differenceInCalendarDays(end, start) + 1;
  const due = t.dueDate ? new Date(t.dueDate) : null;
  const overdue = due && due.getTime() < Date.now() && t.status !== "DONE" && t.status !== "CANCELLED";
  const desc = descToText(t.description);
  const people = t.assigneePeople && t.assigneePeople.length > 0
    ? t.assigneePeople
    : t.assigneeName
    ? [{ name: t.assigneeName, image: t.assigneeImage ?? null, primary: true }]
    : [];
  const durLabel = t.status === "DONE" ? `ใช้เวลาทำ ${durDays} วัน` : t.status === "CANCELLED" ? `แผน ${durDays} วัน` : `ช่วงงาน ${durDays} วัน`;
  return (
    <div className="pointer-events-none fixed z-50 w-[300px] rounded-xl border border-tint/15 bg-card/95 p-3 shadow-2xl backdrop-blur" style={{ left, top }}>
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className={cn("size-2 rounded-full", DOT[t.status] ?? DOT.TODO)} />
        {t.code && <span className="font-mono text-[10px] text-muted-foreground">{t.code}</span>}
        <span className="ml-auto rounded-full bg-tint/10 px-1.5 py-0.5 text-[9px] text-muted-foreground">ความสำคัญ {PRIORITY_LABEL[t.priority] ?? t.priority}</span>
      </div>
      <p className={cn("text-sm font-semibold leading-snug text-foreground", t.status === "DONE" && "line-through")}>{t.title}</p>
      {desc && <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-muted-foreground">{desc}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="rounded-md border border-tint/10 bg-tint/5 px-1.5 py-0.5 text-muted-foreground">{STATUS_LABEL[t.status] ?? t.status}</span>
        <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5", overdue ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200" : "border-tint/10 bg-tint/5 text-muted-foreground")}>
          <Clock className="size-2.5" /> {due ? `ครบกำหนด ${formatThaiDateShort(due)}` : "ไม่มีกำหนดส่ง"}
        </span>
      </div>
      <div className="mt-1.5 text-[10px] text-muted-foreground">
        {formatThaiDateShort(start)} – {formatThaiDateShort(end)} · {durLabel}
      </div>
      {people.length > 0 && (
        <div className="mt-2.5 flex items-center gap-2 border-t border-tint/10 pt-2">
          <div className="flex -space-x-1.5">
            {people.slice(0, 4).map((p, i) => (
              <Avatar key={i} className="size-5 border border-border" title={p.name}>
                {p.image && <AvatarImage src={p.image} />}
                <AvatarFallback className="bg-muted text-[8px]">{p.name?.[0] ?? "?"}</AvatarFallback>
              </Avatar>
            ))}
          </div>
          <span className="truncate text-[11px] text-muted-foreground">{people.length === 1 ? people[0].name : `${people.length} คน`}</span>
        </div>
      )}
    </div>
  );
}
