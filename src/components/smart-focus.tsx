"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import type { Task } from "@prisma/client";
import { updateTaskStatus } from "@/lib/actions/tasks";
import { Button } from "@/components/ui/button";
import {
  Play, Check, Clock, Target, AlertTriangle, Hourglass, PartyPopper,
  ArrowUpRight, Zap, Video, Calendar as CalendarIcon, Coffee, Rocket, Flag,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { taskHref } from "@/lib/task-href";

type GCalEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  meetLink?: string;
  htmlLink?: string;
  allDay: boolean;
  location?: string;
};

type FocusTask = Task & { project?: { slug: string } | null };

type Mode =
  | { kind: "loading" }
  | { kind: "meeting-now"; event: GCalEvent }
  | { kind: "meeting-soon"; event: GCalEvent; minutesUntil: number }
  | { kind: "in-progress"; task: FocusTask }
  | { kind: "overdue"; task: FocusTask }
  | { kind: "next-task"; task: FocusTask }
  | { kind: "all-done" };

const formatMins = (m: number) => (m < 60 ? `${m} นาที` : `${Math.floor(m / 60)} ชม. ${m % 60} นาที`);

export function SmartFocus({
  tasks,
  inProgress,
  overdue,
  topPriority,
  doneToday,
  totalToday,
}: {
  tasks: FocusTask[];
  inProgress: FocusTask | null;
  overdue: FocusTask | null;
  topPriority: FocusTask | null;
  doneToday: number;
  totalToday: number;
}) {
  const [events, setEvents] = useState<GCalEvent[]>([]);
  const [, start] = useTransition();

  useEffect(() => {
    start(async () => {
      try {
        const now = new Date();
        const end = new Date(now.getTime() + 8 * 60 * 60 * 1000);
        const res = await fetch(`/api/calendar?from=${now.toISOString()}&to=${end.toISOString()}`);
        const json = await res.json();
        if (res.ok) setEvents(json.events ?? []);
      } catch {}
    });
  }, []);

  const mode = pickMode({ events, inProgress, overdue, topPriority, hasNoTasks: tasks.length === 0 });

  return (
    <div className="space-y-4">
      <FocusHero mode={mode} doneToday={doneToday} totalToday={totalToday} />
      <MissionBrief
        topPriority={topPriority}
        inProgress={inProgress}
        nextEvent={events[0] ?? null}
        overdue={overdue}
      />
    </div>
  );
}

function pickMode(args: {
  events: GCalEvent[];
  inProgress: FocusTask | null;
  overdue: FocusTask | null;
  topPriority: FocusTask | null;
  hasNoTasks: boolean;
}): Mode {
  const now = Date.now();
  // Find current/imminent meeting (not all-day)
  const meeting = args.events.find((e) => {
    if (e.allDay) return false;
    const s = new Date(e.start).getTime();
    const en = new Date(e.end).getTime();
    return s <= now + 30 * 60 * 1000 && en > now;
  });

  if (meeting) {
    const start = new Date(meeting.start).getTime();
    if (start <= now) return { kind: "meeting-now", event: meeting };
    return { kind: "meeting-soon", event: meeting, minutesUntil: Math.max(1, Math.floor((start - now) / 60000)) };
  }

  if (args.inProgress) return { kind: "in-progress", task: args.inProgress };
  if (args.overdue && args.overdue.priority === "URGENT") return { kind: "overdue", task: args.overdue };
  if (args.overdue) return { kind: "overdue", task: args.overdue };
  if (args.topPriority) return { kind: "next-task", task: args.topPriority };
  if (args.hasNoTasks) return { kind: "all-done" };
  return { kind: "all-done" };
}

function FocusHero({ mode, doneToday, totalToday }: { mode: Mode; doneToday: number; totalToday: number }) {
  const [pending, start] = useTransition();

  const handle = (taskId: string, status: "IN_PROGRESS" | "DONE") => {
    start(async () => {
      try {
        await updateTaskStatus(taskId, status);
        toast.success(status === "DONE" ? "เยี่ยม! งานเสร็จแล้ว 🎉" : "ลุยเลย 💪");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  if (mode.kind === "loading") {
    return <div className="h-28 animate-pulse rounded-2xl border border-tint/10 bg-tint/[0.02]" />;
  }

  if (mode.kind === "meeting-now" || mode.kind === "meeting-soon") {
    const e = mode.event;
    const isNow = mode.kind === "meeting-now";
    return (
      <Hero
        accent={isNow ? "emerald" : "amber"}
        label={isNow ? "🟢 กำลังประชุม" : `อีก ${mode.kind === "meeting-soon" ? mode.minutesUntil : 0} นาที`}
        icon={CalendarIcon}
        title={e.title}
        meta={[
          {
            icon: Clock,
            text: `${new Date(e.start).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })} - ${new Date(e.end).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}`,
          },
          ...(e.location ? [{ icon: CalendarIcon, text: e.location }] : []),
        ]}
        actions={
          <>
            {e.meetLink && (
              <a href={e.meetLink} target="_blank" rel="noopener noreferrer">
                <Button size="sm" className="gap-2 bg-emerald-500/90 shadow-lg shadow-emerald-500/20 hover:bg-emerald-500">
                  <Video className="size-4" />
                  เข้าประชุม
                </Button>
              </a>
            )}
            {e.htmlLink && (
              <a href={e.htmlLink} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" className="border-tint/15 bg-tint/5">
                  ดูใน Google Calendar
                </Button>
              </a>
            )}
          </>
        }
      />
    );
  }

  if (mode.kind === "in-progress") {
    const t = mode.task;
    return (
      <Hero
        accent="emerald"
        label={<><Zap className="size-3" /> กำลังทำต่อ</>}
        icon={Zap}
        title={t.title}
        href={taskHref(t.id, t.project?.slug)}
        meta={taskMeta(t)}
        actions={
          <>
            <Button onClick={() => handle(t.id, "DONE")} disabled={pending} size="sm" className="gap-2 bg-emerald-500/90 shadow-lg shadow-emerald-500/20 hover:bg-emerald-500">
              <Check className="size-4" /> ทำเสร็จ
            </Button>
            <Link href={taskHref(t.id, t.project?.slug)}>
              <Button variant="outline" size="sm" className="border-tint/15 bg-tint/5">ดูรายละเอียด</Button>
            </Link>
          </>
        }
      />
    );
  }

  if (mode.kind === "overdue") {
    const t = mode.task;
    return (
      <Hero
        accent="red"
        label={<><AlertTriangle className="size-3" /> เกินกำหนด · ต้องทำก่อน!</>}
        icon={AlertTriangle}
        title={t.title}
        href={taskHref(t.id, t.project?.slug)}
        meta={taskMeta(t)}
        actions={
          <>
            <Button onClick={() => handle(t.id, "IN_PROGRESS")} disabled={pending} size="sm" className="gap-2 shadow-lg shadow-red-500/20">
              <Play className="size-4" /> เริ่มเลย
            </Button>
            <Link href={taskHref(t.id, t.project?.slug)}>
              <Button variant="outline" size="sm" className="border-tint/15 bg-tint/5">ดูรายละเอียด</Button>
            </Link>
          </>
        }
        alarm
      />
    );
  }

  if (mode.kind === "next-task") {
    const t = mode.task;
    const accent = t.priority === "URGENT" ? "red" : t.priority === "HIGH" ? "amber" : "sky";
    return (
      <Hero
        accent={accent}
        label={<><Target className="size-3 text-amber-600 dark:text-amber-300" /> Focus วันนี้</>}
        icon={Target}
        title={t.title}
        href={taskHref(t.id, t.project?.slug)}
        meta={taskMeta(t)}
        actions={
          <>
            <Button onClick={() => handle(t.id, "IN_PROGRESS")} disabled={pending} size="sm" className="gap-2 shadow-lg">
              <Play className="size-4" /> เริ่มเลย
            </Button>
            <Link href={taskHref(t.id, t.project?.slug)}>
              <Button variant="outline" size="sm" className="border-tint/15 bg-tint/5">ดูรายละเอียด</Button>
            </Link>
          </>
        }
      />
    );
  }

  // all-done
  return (
    <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-tint/[0.02] to-transparent p-6 text-center">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_top,_oklch(0.75_0.18_150_/_15%)_0%,_transparent_60%)]" />
      <PartyPopper className="relative mx-auto size-9 text-emerald-600 dark:text-emerald-300" />
      <h3 className="relative mt-2 text-lg font-semibold">งานวันนี้เคลียร์แล้ว</h3>
      <p className="relative mt-1 text-sm text-muted-foreground">
        {doneToday > 0 ? `วันนี้ทำเสร็จ ${doneToday} งาน · ` : ""}พักหายใจ ☕ หรือช่วยเพื่อนในทีม
      </p>
      <div className="relative mt-4 inline-flex gap-2">
        <Link href="/tasks">
          <Button variant="outline" size="sm" className="border-tint/15 bg-tint/5"><Coffee className="mr-1.5 size-3.5" /> ดูงานทั้งหมด</Button>
        </Link>
      </div>
    </div>
  );
}

const ACCENT: Record<string, { stripe: string; gradient: string; ring: string; glow: string }> = {
  red: {
    stripe: "bg-red-500",
    gradient: "from-red-500/20 via-rose-500/5 to-transparent",
    ring: "ring-red-500/30",
    glow: "radial-gradient(circle, oklch(0.7 0.2 25 / 25%), transparent 70%)",
  },
  amber: {
    stripe: "bg-amber-500",
    gradient: "from-amber-500/20 via-orange-500/5 to-transparent",
    ring: "ring-amber-500/30",
    glow: "radial-gradient(circle, oklch(0.75 0.18 60 / 22%), transparent 70%)",
  },
  emerald: {
    stripe: "bg-emerald-500",
    gradient: "from-emerald-500/15 via-green-500/5 to-transparent",
    ring: "ring-emerald-500/30",
    glow: "radial-gradient(circle, oklch(0.75 0.18 150 / 20%), transparent 70%)",
  },
  sky: {
    stripe: "bg-sky-500",
    gradient: "from-sky-500/15 via-cyan-500/5 to-transparent",
    ring: "ring-sky-500/20",
    glow: "radial-gradient(circle, oklch(0.7 0.15 230 / 18%), transparent 70%)",
  },
};

function Hero({
  accent,
  label,
  icon: Icon,
  title,
  href,
  meta,
  actions,
  alarm = false,
}: {
  accent: keyof typeof ACCENT;
  label: React.ReactNode;
  icon: React.ElementType;
  title: string;
  href?: string;
  meta?: Array<{ icon: React.ElementType; text: string }>;
  actions: React.ReactNode;
  alarm?: boolean;
}) {
  const a = ACCENT[accent];
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl bg-gradient-to-br p-4 transition-all",
        a.gradient,
      )}
    >
      <div className="pointer-events-none absolute -right-20 -top-20 size-52 rounded-full blur-3xl" style={{ background: a.glow }} />

      <div className="relative">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-tint/10 bg-tint/5 px-3 py-1 text-[11px] font-medium text-foreground backdrop-blur">
          {label}
        </div>

        <div className="flex items-start gap-3">
          <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          {href ? (
            <Link href={href} className="group/title inline-flex items-start gap-2">
              <h2 className="text-lg font-semibold leading-snug tracking-tight transition-colors group-hover/title:text-foreground md:text-xl">
                {title}
              </h2>
              <ArrowUpRight className="mt-1.5 size-4 shrink-0 text-muted-foreground opacity-0 transition group-hover/title:opacity-100" />
            </Link>
          ) : (
            <h2 className="text-lg font-semibold leading-snug tracking-tight md:text-xl">{title}</h2>
          )}
        </div>

        {meta && meta.length > 0 && (
          <div className="ml-7 mt-2 flex flex-wrap items-center gap-2 text-xs">
            {meta.map((m, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-muted-foreground">
                <m.icon className="size-3" />
                {m.text}
              </span>
            ))}
          </div>
        )}

        <div className="ml-7 mt-3 flex flex-wrap items-center gap-2">{actions}</div>
      </div>
    </div>
  );
}

function taskMeta(t: Task) {
  const meta: Array<{ icon: React.ElementType; text: string }> = [];
  meta.push({ icon: Flag, text: t.priority });
  if (t.dueDate) {
    meta.push({
      icon: Clock,
      text: new Date(t.dueDate).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
    });
  }
  if (t.estimatedMinutes) meta.push({ icon: Hourglass, text: `~${t.estimatedMinutes} นาที` });
  if (t.sourceRef) meta.push({ icon: () => <span className="font-mono text-[10px]">#</span>, text: t.sourceRef });
  return meta;
}

// ===== Mission Brief — 3 bullet items =====

function MissionBrief({
  topPriority,
  inProgress,
  nextEvent,
  overdue,
}: {
  topPriority: FocusTask | null;
  inProgress: FocusTask | null;
  nextEvent: GCalEvent | null;
  overdue: FocusTask | null;
}) {
  // Build 3 distinct items; skip duplicates of focus
  type Item = {
    icon: React.ElementType;
    label: string;
    title: string;
    href?: string;
    tone: string;
    sub?: string;
  };

  const items: Item[] = [];

  if (overdue) {
    items.push({
      icon: AlertTriangle,
      label: "ต้องเคลียร์",
      title: overdue.title,
      href: taskHref(overdue.id, overdue.project?.slug),
      tone: "text-red-600 dark:text-red-300",
      sub: overdue.dueDate ? `เลย ${formatRelative(new Date(overdue.dueDate))}` : "เกินกำหนด",
    });
  } else if (topPriority && topPriority.id !== inProgress?.id) {
    items.push({
      icon: Target,
      label: "Top priority",
      title: topPriority.title,
      href: taskHref(topPriority.id, topPriority.project?.slug),
      tone: "text-amber-600 dark:text-amber-300",
      sub: topPriority.priority,
    });
  }

  if (nextEvent) {
    items.push({
      icon: CalendarIcon,
      label: "ประชุมถัดไป",
      title: nextEvent.title,
      href: nextEvent.htmlLink,
      tone: "text-sky-600 dark:text-sky-300",
      sub: new Date(nextEvent.start).toLocaleString("th-TH", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }),
    });
  }

  if (inProgress && inProgress.id !== overdue?.id) {
    items.push({
      icon: Zap,
      label: "ทำต่อ",
      title: inProgress.title,
      href: taskHref(inProgress.id, inProgress.project?.slug),
      tone: "text-emerald-600 dark:text-emerald-300",
      sub: "กำลังทำอยู่",
    });
  }

  // Stretch goal — pick a non-urgent task to keep momentum
  if (items.length < 3 && topPriority && topPriority.id !== overdue?.id && topPriority.id !== inProgress?.id) {
    items.push({
      icon: Rocket,
      label: "Stretch goal",
      title: topPriority.title,
      href: taskHref(topPriority.id, topPriority.project?.slug),
      tone: "text-violet-600 dark:text-violet-300",
      sub: "เพิ่มแรงบวก",
    });
  }

  if (items.length === 0) return null;

  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {items.slice(0, 3).map((it, i) => (
        <BriefRow key={i} item={it} />
      ))}
    </div>
  );
}

function BriefRow({ item }: { item: { icon: React.ElementType; label: string; title: string; href?: string; tone: string; sub?: string } }) {
  const inner = (
    <div className="group flex items-start gap-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-3 transition-colors hover:border-tint/20 hover:bg-tint/[0.04]">
      <div className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border border-tint/10 bg-tint/5", item.tone)}>
        <item.icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className={cn("text-[10px] font-semibold uppercase tracking-wider", item.tone)}>{item.label}</div>
        <div className="truncate text-sm font-medium text-foreground">{item.title}</div>
        {item.sub && <div className="truncate text-[11px] text-muted-foreground">{item.sub}</div>}
      </div>
      {item.href && <ArrowUpRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100" />}
    </div>
  );
  return item.href ? (
    item.href.startsWith("/") ? <Link href={item.href}>{inner}</Link> : <a href={item.href} target="_blank" rel="noopener noreferrer">{inner}</a>
  ) : inner;
}

function formatRelative(d: Date) {
  const now = Date.now();
  const diff = d.getTime() - now;
  const m = Math.abs(Math.floor(diff / 60000));
  if (m < 60) return `${m} นาที`;
  if (m < 1440) return `${Math.floor(m / 60)} ชม.`;
  return `${Math.floor(m / 1440)} วัน`;
}
