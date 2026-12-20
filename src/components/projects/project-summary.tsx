"use client";

import { useState } from "react";
import Link from "next/link";
import type { Task, ProjectStatus } from "@prisma/client";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ProjectCalendar, type CalEvent } from "@/components/projects/project-calendar";
import { SummaryUrgent } from "@/components/projects/summary-urgent";
import { CalendarClock, GraduationCap, Rocket, Gauge, TrendingUp, CheckCircle2, X, Clock, ExternalLink } from "lucide-react";
import { cn, formatThaiDateShort, formatTime } from "@/lib/utils";
import { taskHref } from "@/lib/tasks/href";

type SummaryTask = Task & { assignee?: { id: string; name: string | null; image: string | null } };

const STATUSES = [
  { key: "TODO", label: "รอทำ", bar: "bg-zinc-400", hex: "#a1a1aa" },
  { key: "IN_PROGRESS", label: "กำลังทำ", bar: "bg-amber-400", hex: "#fbbf24" },
  { key: "BLOCKED", label: "ติดขัด", bar: "bg-red-400", hex: "#f87171" },
  { key: "DONE", label: "เสร็จ", bar: "bg-emerald-400", hex: "#34d399" },
  { key: "CANCELLED", label: "ยกเลิก", bar: "bg-zinc-600", hex: "#52525b" },
];

const PRIORITIES = [
  { key: "URGENT", label: "เร่งด่วน", tone: "text-red-600 dark:text-red-300" },
  { key: "HIGH", label: "สูง", tone: "text-amber-600 dark:text-amber-300" },
  { key: "MEDIUM", label: "ปานกลาง", tone: "text-sky-600 dark:text-sky-300" },
  { key: "LOW", label: "ต่ำ", tone: "text-muted-foreground" },
];

export function ProjectSummary({
  slug,
  tasks,
  boards = [],
  events = [],
  golive = null,
  deploys = null,
  endDate = null,
  status = "ACTIVE",
}: {
  slug: string;
  tasks: SummaryTask[];
  boards?: { key: string; label: string }[];
  events?: CalEvent[];
  golive?: string | null;
  deploys?: string | null;
  endDate?: string | null;
  status?: ProjectStatus;
}) {
  const now = new Date();
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "DONE").length;
  const inProgress = tasks.filter((t) => t.status === "IN_PROGRESS").length;
  const todo = tasks.filter((t) => t.status === "TODO").length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;
  const [peek, setPeek] = useState<{ title: string; tasks: SummaryTask[] } | null>(null);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <Tile label="งานทั้งหมด" value={total} />
        <Tile label="รอทำ" value={todo} tone="text-muted-foreground" />
        <Tile label="กำลังทำ" value={inProgress} tone="text-amber-600 dark:text-amber-300" />
        <Tile label="เสร็จ" value={done} tone="text-emerald-600 dark:text-emerald-300" />
        <Tile label="ความคืบหน้า" value={`${progress}%`} />
      </div>

      {/* Go-live readiness + on-time forecast + deploy rounds */}
      <GoLivePanel slug={slug} tasks={tasks} golive={golive} deploys={deploys} endDate={endDate} status={status} now={now} events={events} />

      {/* A — actionable: tasks needing attention now */}
      <SummaryUrgent tasks={tasks} />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* By board */}
        <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">ความคืบหน้าตามบอร์ด</h3>
          <div className="space-y-3">
            {boards.map((b) => {
              const list = tasks.filter((t) => t.board === b.key);
              const d = list.filter((t) => t.status === "DONE").length;
              const p = list.length > 0 ? Math.round((d / list.length) * 100) : 0;
              return (
                <div key={b.key}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{b.label}</span>
                    <span className="text-muted-foreground">{d}/{list.length} · {p}%</span>
                  </div>
                  <Progress value={p} className="mt-1 h-1.5" />
                </div>
              );
            })}
            {(() => {
              const none = tasks.filter((t) => !t.board).length;
              return none > 0 ? <p className="text-[11px] text-muted-foreground">ยังไม่ระบุบอร์ด {none} งาน</p> : null;
            })()}
          </div>
        </section>

        {/* By status — donut */}
        <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">แยกตามสถานะ</h3>
          <StatusDonut tasks={tasks} total={total} />
        </section>
      </div>

      {/* Deadlines — คลิกแต่ละช่องเพื่อดูรายการงาน */}
      {(() => {
        const active = (t: SummaryTask) => t.status !== "DONE" && t.status !== "CANCELLED";
        const weekAhead = new Date(now.getTime() + 7 * 86400000);
        const overdue = tasks.filter((t) => active(t) && t.dueDate && new Date(t.dueDate) < now);
        const dueSoon = tasks.filter((t) => active(t) && t.dueDate && new Date(t.dueDate) >= now && new Date(t.dueDate) <= weekAhead);
        const noDue = tasks.filter((t) => active(t) && !t.dueDate);
        const unassigned = tasks.filter((t) => active(t) && !t.assignee);
        return (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Tile label="เกินกำหนด" value={overdue.length} tone="text-red-600 dark:text-red-300" onClick={overdue.length ? () => setPeek({ title: "งานที่เกินกำหนด", tasks: overdue }) : undefined} />
            <Tile label="ครบใน 7 วัน" value={dueSoon.length} tone="text-amber-600 dark:text-amber-300" onClick={dueSoon.length ? () => setPeek({ title: "งานที่ครบกำหนดใน 7 วัน", tasks: dueSoon }) : undefined} />
            <Tile label="ไม่มีกำหนดส่ง" value={noDue.length} tone="text-muted-foreground" onClick={noDue.length ? () => setPeek({ title: "งานที่ยังไม่กำหนดวันส่ง", tasks: noDue }) : undefined} />
            <Tile label="ยังไม่มอบหมาย" value={unassigned.length} tone="text-amber-600 dark:text-amber-300" onClick={unassigned.length ? () => setPeek({ title: "งานที่ยังไม่มอบหมาย", tasks: unassigned }) : undefined} />
          </div>
        );
      })()}

      {peek && <TaskPeekModal title={peek.title} tasks={peek.tasks} slug={slug} onClose={() => setPeek(null)} />}

      {/* By assignee */}
      <PeopleSummary tasks={tasks} now={now} />

      {/* By priority */}
      <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">แยกตามความสำคัญ</h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {PRIORITIES.map((p) => {
            const n = tasks.filter((t) => t.priority === p.key).length;
            return (
              <div key={p.key} className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
                <div className="text-[11px] text-muted-foreground">{p.label}</div>
                <div className={cn("mt-0.5 text-xl font-semibold tabular-nums", p.tone)}>{n}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Whole-project calendar — tasks (by due date) + meetings/trainings — kept at the bottom */}
      <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        {(() => {
          const next = [...events]
            .filter((e) => new Date(e.startAt).getTime() >= now.getTime() - 3600000)
            .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())[0];
          if (!next) return null;
          const isDeploy = next.kind === "deploy";
          return (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-sky-500/20 bg-sky-500/[0.06] px-3 py-2 text-xs">
              {next.kind === "training" ? <GraduationCap className="size-4 shrink-0 text-violet-600 dark:text-violet-300" /> : isDeploy ? <Rocket className="size-4 shrink-0 text-orange-600 dark:text-orange-300" /> : <CalendarClock className="size-4 shrink-0 text-sky-600 dark:text-sky-300" />}
              <span className="text-muted-foreground">{next.kind === "training" ? "อบรมครั้งถัดไป" : isDeploy ? "Deploy ครั้งถัดไป" : "นัดถัดไป"}:</span>
              <span className="truncate font-medium text-foreground">{next.title}</span>
              <span className="ml-auto shrink-0 text-muted-foreground">{formatThaiDateShort(next.startAt)} {formatTime(next.startAt)}</span>
            </div>
          );
        })()}
        <ProjectCalendar slug={slug} tasks={tasks} events={events} />
      </section>
    </div>
  );
}

function PeopleSummary({ tasks, now }: { tasks: SummaryTask[]; now: Date }) {
  const groups = new Map<
    string,
    { id: string; name: string | null; image: string | null; total: number; done: number; inProgress: number; overdue: number }
  >();
  for (const t of tasks) {
    const a = t.assignee;
    if (!a) continue;
    const g = groups.get(a.id) ?? { id: a.id, name: a.name, image: a.image, total: 0, done: 0, inProgress: 0, overdue: 0 };
    g.total++;
    if (t.status === "DONE") g.done++;
    if (t.status === "IN_PROGRESS") g.inProgress++;
    if (t.status !== "DONE" && t.status !== "CANCELLED" && t.dueDate && new Date(t.dueDate) < now) g.overdue++;
    groups.set(a.id, g);
  }
  // Surface overloaded / behind people first: most overdue, then most active work, then total.
  const people = [...groups.values()].sort((a, b) => b.overdue - a.overdue || b.inProgress - a.inProgress || b.total - a.total);
  const unassigned = tasks.filter((t) => !t.assignee).length;

  return (
    <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
      <h3 className="mb-3 flex items-center justify-between text-sm font-semibold text-muted-foreground">
        <span>สรุปรายคน ({people.length})</span>
        {unassigned > 0 && (
          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-normal text-amber-600 dark:text-amber-300">
            ยังไม่มอบหมาย {unassigned}
          </span>
        )}
      </h3>
      {people.length === 0 ? (
        <p className="text-xs text-muted-foreground">ยังไม่มีงานที่มอบหมาย</p>
      ) : (
        <div className="space-y-3">
          {people.map((p) => {
            const prog = p.total > 0 ? Math.round((p.done / p.total) * 100) : 0;
            return (
              <div key={p.id} className={cn("flex items-center gap-3 rounded-lg p-2", p.overdue > 0 ? "border border-red-500/20 bg-red-500/[0.04]" : "")}>
                <Avatar className="size-8 shrink-0">
                  {p.image && <AvatarImage src={p.image} />}
                  <AvatarFallback className="bg-muted text-[10px]">{p.name?.[0] ?? "?"}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-foreground">{p.name ?? "ไม่ระบุ"}</span>
                      {p.overdue > 0 && <span className="shrink-0 rounded-full border border-red-500/30 bg-red-500/10 px-1.5 text-[10px] text-red-600 dark:text-red-300">เกิน {p.overdue}</span>}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {p.inProgress > 0 && <span className="mr-1.5 text-amber-600 dark:text-amber-300">ทำอยู่ {p.inProgress}</span>}
                      {p.done}/{p.total} · {prog}%
                    </span>
                  </div>
                  <Progress value={prog} className="mt-1 h-1.5" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function StatusDonut({ tasks, total }: { tasks: SummaryTask[]; total: number }) {
  const counts = STATUSES.map((s) => ({ ...s, n: tasks.filter((t) => t.status === s.key).length })).filter((s) => s.n > 0);
  const r = 42;
  const C = 2 * Math.PI * r;
  // where each slice starts on the ring = total length of the slices before it
  const segs = counts.map((s) => (s.n / total) * C);
  const starts = segs.map((_, i) => segs.slice(0, i).reduce((a, b) => a + b, 0));

  if (total === 0) return <p className="text-xs text-muted-foreground">ยังไม่มีงาน</p>;

  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 120 120" className="size-32 shrink-0">
        <g transform="rotate(-90 60 60)">
          <circle cx="60" cy="60" r={r} fill="none" className="stroke-tint/10" strokeWidth="16" />
          {counts.map((s, i) => {
            const seg = segs[i];
            return (
              <circle
                key={s.key}
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke={s.hex}
                strokeWidth="16"
                strokeDasharray={`${seg} ${C - seg}`}
                strokeDashoffset={-starts[i]}
              />
            );
          })}
        </g>
        <text x="60" y="57" textAnchor="middle" className="fill-foreground" fontSize="22" fontWeight="700">{total}</text>
        <text x="60" y="74" textAnchor="middle" className="fill-muted-foreground" fontSize="10">งาน</text>
      </svg>
      <div className="flex-1 space-y-1.5">
        {STATUSES.map((s) => {
          const n = tasks.filter((t) => t.status === s.key).length;
          const p = total > 0 ? Math.round((n / total) * 100) : 0;
          return (
            <div key={s.key} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground"><span className="size-2 rounded-full" style={{ background: s.hex }} /> {s.label}</span>
              <span className="tabular-nums text-muted-foreground">{n} · {p}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Tile({ label, value, tone, onClick }: { label: string; value: number | string; tone?: string; onClick?: () => void }) {
  const inner = (
    <>
      <div className="flex items-center justify-between">
        <div className="text-[11px] text-muted-foreground">{label}</div>
        {onClick && <ExternalLink className="size-3 text-muted-foreground" />}
      </div>
      <div className={cn("mt-0.5 text-xl font-semibold tabular-nums", tone)}>{value}</div>
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3 text-left transition hover:border-tint/25 hover:bg-tint/[0.04]">
        {inner}
      </button>
    );
  }
  return <div className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3">{inner}</div>;
}

const statusTone: Record<string, string> = {
  TODO: "text-muted-foreground",
  IN_PROGRESS: "text-amber-600 dark:text-amber-300",
  BLOCKED: "text-red-600 dark:text-red-300",
  DONE: "text-emerald-600 dark:text-emerald-300",
  CANCELLED: "text-muted-foreground",
};

// Modal listing a filtered set of tasks; each links to the task detail.
function TaskPeekModal({ title, tasks, slug, onClose }: { title: string; tasks: SummaryTask[]; slug: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="max-h-[80dvh] w-full max-w-lg overflow-hidden rounded-xl border border-tint/10 bg-card shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-tint/10 px-4 py-3">
          <h3 className="text-sm font-semibold text-foreground">{title} <span className="font-normal text-muted-foreground">({tasks.length})</span></h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
        </div>
        <div className="max-h-[68dvh] divide-y divide-tint/5 overflow-y-auto">
          {tasks.map((t) => {
            const overdue = t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "DONE" && t.status !== "CANCELLED";
            return (
              <Link key={t.id} href={taskHref(t.id, slug)} className="flex items-center gap-2.5 px-4 py-2.5 transition hover:bg-tint/5">
                <span className="w-16 shrink-0 truncate font-mono text-[10px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{t.title}</span>
                {t.assignee ? (
                  <Avatar className="size-5 shrink-0" title={t.assignee.name ?? undefined}>
                    {t.assignee.image && <AvatarImage src={t.assignee.image} />}
                    <AvatarFallback className="bg-muted text-[8px]">{t.assignee.name?.[0] ?? "?"}</AvatarFallback>
                  </Avatar>
                ) : (
                  <span className="shrink-0 text-[10px] text-amber-600 dark:text-amber-300/80">ไม่มีผู้รับ</span>
                )}
                <span className={cn("hidden w-20 shrink-0 items-center justify-end gap-1 text-[10px] sm:flex", overdue ? "text-red-600 dark:text-red-300" : "text-muted-foreground")}>
                  {t.dueDate ? (<><Clock className="size-2.5" /> {formatThaiDateShort(t.dueDate)}</>) : <span className="text-muted-foreground">ไม่มีกำหนด</span>}
                </span>
                <span className={cn("hidden shrink-0 text-[10px] sm:inline", statusTone[t.status])}>{t.status}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Go-live readiness / forecast / deploy ───────────────────────────────────
const DAY = 86400000;
type DeployRound = { title: string; date: string; features: string; pre: { done?: boolean }[]; post: { done?: boolean }[] };

function parseArr(v: string | null): unknown[] {
  if (!v) return [];
  try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch { return []; }
}
function ckPct(items: { done?: boolean }[]) {
  const total = items.length;
  const d = items.filter((i) => i?.done).length;
  return { done: d, total, pct: total ? Math.round((d / total) * 100) : 0 };
}
const tone3 = (pct: number) => (pct >= 80 ? "text-emerald-600 dark:text-emerald-300" : pct >= 50 ? "text-amber-600 dark:text-amber-300" : "text-red-600 dark:text-red-300");
const ring3 = (pct: number) => (pct >= 80 ? "#34d399" : pct >= 50 ? "#fbbf24" : "#f87171");

function GoLivePanel({
  slug,
  tasks,
  golive,
  deploys,
  endDate,
  status,
  now,
  events,
}: {
  slug: string;
  tasks: SummaryTask[];
  golive: string | null;
  deploys: string | null;
  endDate: string | null;
  status: ProjectStatus;
  now: Date;
  events: CalEvent[];
}) {
  const nowMs = now.getTime();
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "DONE").length;
  const taskPct = total ? Math.round((done / total) * 100) : 0;

  const gl = ckPct(parseArr(golive) as { done?: boolean }[]);

  const rounds: DeployRound[] = (parseArr(deploys) as Record<string, unknown>[]).map((r) => ({
    title: typeof r.title === "string" ? r.title : "Deploy",
    date: typeof r.date === "string" ? r.date : "",
    features: typeof r.features === "string" ? r.features : "",
    pre: Array.isArray(r.pre) ? (r.pre as { done?: boolean }[]) : [],
    post: Array.isArray(r.post) ? (r.post as { done?: boolean }[]) : [],
  }));
  const upcoming = rounds
    .filter((r) => r.date && new Date(r.date).getTime() >= nowMs)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const nextRound = upcoming[0] ?? (rounds.length ? rounds[rounds.length - 1] : null);
  const deployPre = nextRound ? ckPct(nextRound.pre) : { done: 0, total: 0, pct: 0 };

  // Composite readiness — weights renormalized over components that are set up.
  const comps = [
    { key: "task", w: 0.5, pct: taskPct, applicable: total > 0, label: "งานเสร็จ", sub: `${done}/${total}` },
    { key: "golive", w: 0.3, pct: gl.pct, applicable: gl.total > 0, label: "Go-live checklist", sub: `${gl.done}/${gl.total}` },
    { key: "deploy", w: 0.2, pct: deployPre.pct, applicable: deployPre.total > 0, label: "Deploy checklist (รอบถัดไป)", sub: `${deployPre.done}/${deployPre.total}` },
  ];
  const appl = comps.filter((c) => c.applicable);
  const wsum = appl.reduce((s, c) => s + c.w, 0) || 1;
  const readiness = Math.round(appl.reduce((s, c) => s + c.pct * c.w, 0) / wsum);

  // "Go-live แล้ว" → ซ่อนแผงความพร้อม/พยากรณ์ แล้วเน้น deploy rounds แทน.
  const isLive = (gl.total > 0 && gl.done === gl.total) || status === "COMPLETED" || status === "ARCHIVED";

  // On-time forecast vs target endDate, from recent velocity.
  const active = tasks.filter((t) => t.status !== "DONE" && t.status !== "CANCELLED");
  const remaining = active.length;
  const overdue = active.filter((t) => t.dueDate && new Date(t.dueDate).getTime() < nowMs).length;
  const doneLast14 = tasks.filter((t) => t.status === "DONE" && t.completedAt && new Date(t.completedAt).getTime() > nowMs - 14 * DAY).length;
  const perWeek = doneLast14 / 2;
  const weeksNeeded = perWeek > 0 ? remaining / perWeek : null;
  const target = endDate ? new Date(endDate) : null;
  const daysToTarget = target ? Math.ceil((target.getTime() - nowMs) / DAY) : null;
  const projectedMs = weeksNeeded != null ? nowMs + weeksNeeded * 7 * DAY : null;
  let prob: number | null = null;
  if (remaining === 0) prob = 100;
  else if (weeksNeeded != null && daysToTarget != null) {
    const slack = daysToTarget / 7 - weeksNeeded;
    prob = Math.max(5, Math.min(98, Math.round(75 + slack * 15 - overdue * 10)));
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* Readiness — hidden once go-live is done */}
      {!isLive && (
        <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Gauge className="size-4 text-sky-600 dark:text-sky-300" /> ความพร้อม Go-live
          </h3>
          <div className="flex items-center gap-4">
            <ReadinessRing pct={readiness} />
            <div className="min-w-0 flex-1 space-y-2">
              {comps.map((c) => (
                <div key={c.key} className={cn(!c.applicable && "opacity-40")}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">{c.label}</span>
                    <span className="tabular-nums text-muted-foreground">{c.applicable ? `${c.sub} · ${c.pct}%` : "ยังไม่ตั้ง"}</span>
                  </div>
                  <Progress value={c.applicable ? c.pct : 0} className="mt-1 h-1.5" />
                </div>
              ))}
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">ถ่วงน้ำหนัก งาน 50% · go-live 30% · deploy 20% (เฉพาะส่วนที่ตั้งค่าแล้ว)</p>
        </section>
      )}

      {/* Live banner — when go-live is complete */}
      {isLive && (
        <section className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-200">
            <CheckCircle2 className="size-4" /> Go-live แล้ว
          </h3>
          <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-100/80">โปรเจกต์ขึ้นใช้งานจริงแล้ว — ติดตามการอัปเดตได้จาก Deploy rounds ด้านขวา</p>
          <div className="mt-3 flex items-center justify-between rounded-lg border border-tint/10 bg-tint/[0.03] px-3 py-2 text-xs">
            <span className="text-muted-foreground">งานเสร็จ</span>
            <span className="font-semibold tabular-nums text-foreground">{done}/{total} · {taskPct}%</span>
          </div>
        </section>
      )}

      {/* On-time forecast — hidden once go-live is done */}
      {!isLive && (
        <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <TrendingUp className="size-4 text-violet-600 dark:text-violet-300" /> พยากรณ์ทันเป้า
          </h3>
          {prob == null ? (
            <p className="text-xs text-muted-foreground">
              {remaining > 0 && perWeek === 0 ? "งานหยุดนิ่ง (ไม่มีงานเสร็จใน 14 วัน) — ประเมินไม่ได้" : "ยังไม่มีข้อมูลพอประเมิน"}
            </p>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-baseline gap-2">
                <span className={cn("text-3xl font-bold tabular-nums", tone3(prob))}>{prob}%</span>
                <span className="text-xs text-muted-foreground">โอกาสทันเป้าหมาย</span>
              </div>
              <div className="space-y-1 text-xs text-muted-foreground">
                {target && <div className="flex justify-between"><span>เป้าหมาย</span><span className="tabular-nums text-muted-foreground">{formatThaiDateShort(endDate!)} ({daysToTarget! >= 0 ? `เหลือ ${daysToTarget} วัน` : `เลย ${-daysToTarget!} วัน`})</span></div>}
                {projectedMs != null && <div className="flex justify-between"><span>คาดเสร็จ</span><span className="tabular-nums text-muted-foreground">~{formatThaiDateShort(new Date(projectedMs).toISOString())}</span></div>}
                <div className="flex justify-between"><span>งานค้าง</span><span className="tabular-nums text-muted-foreground">{remaining} งาน{overdue > 0 ? ` · เกินกำหนด ${overdue}` : ""}</span></div>
                <div className="flex justify-between"><span>ความเร็ว (14 วัน)</span><span className="tabular-nums text-muted-foreground">{doneLast14} งาน</span></div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Upcoming activities — next 3 (meeting / training / deploy) */}
      <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <CalendarClock className="size-4 text-sky-600 dark:text-sky-300" /> กิจกรรมที่กำลังมาถึง
        </h3>
        {(() => {
          const upcoming = [...events]
            .filter((e) => new Date(e.startAt).getTime() >= nowMs - 3600000)
            .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
            .slice(0, 3);
          if (upcoming.length === 0) {
            return <p className="text-xs text-muted-foreground">ยังไม่มีกิจกรรมที่กำลังจะถึง — ประชุม / เทรนนิ่ง / deploy จะมาแสดงที่นี่</p>;
          }
          const tabOf = (k: CalEvent["kind"]) => (k === "deploy" ? "deploy" : k === "training" ? "training" : "meeting");
          return (
            <ul className="space-y-2">
              {upcoming.map((e) => (
                <li key={e.id}>
                  <Link href={`/projects/${slug}/${tabOf(e.kind)}`} className="flex items-center gap-2 rounded-lg border border-tint/10 bg-tint/[0.02] px-3 py-2 text-xs transition hover:border-tint/20 hover:bg-tint/[0.04]">
                    {e.kind === "training" ? <GraduationCap className="size-3.5 shrink-0 text-violet-600 dark:text-violet-300" /> : e.kind === "deploy" ? <Rocket className="size-3.5 shrink-0 text-orange-600 dark:text-orange-300" /> : <CalendarClock className="size-3.5 shrink-0 text-sky-600 dark:text-sky-300" />}
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{e.title}</span>
                    <span className="shrink-0 text-muted-foreground">{formatThaiDateShort(e.startAt)} {formatTime(e.startAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          );
        })()}
      </section>
    </div>
  );
}

function ReadinessRing({ pct }: { pct: number }) {
  const r = 34;
  const C = 2 * Math.PI * r;
  const seg = (pct / 100) * C;
  return (
    <svg viewBox="0 0 90 90" className="size-24 shrink-0">
      <g transform="rotate(-90 45 45)">
        <circle cx="45" cy="45" r={r} fill="none" className="stroke-tint/10" strokeWidth="9" />
        <circle cx="45" cy="45" r={r} fill="none" stroke={ring3(pct)} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${seg} ${C - seg}`} />
      </g>
      <text x="45" y="48" textAnchor="middle" className="fill-foreground" fontSize="20" fontWeight="700">{pct}</text>
      <text x="45" y="62" textAnchor="middle" className="fill-muted-foreground" fontSize="8">% พร้อม</text>
    </svg>
  );
}
