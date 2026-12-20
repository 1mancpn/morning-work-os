"use client";

import { useState } from "react";
import type { Task } from "@prisma/client";
import { taskHref } from "@/lib/tasks/href";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  addWeeks,
  addMonths,
  addDays,
  eachDayOfInterval,
  isSameDay,
  isSameMonth,
} from "date-fns";
import { ChevronLeft, ChevronRight, Calendar as CalIcon, Users, GraduationCap, Rocket, ExternalLink } from "lucide-react";
import Link from "next/link";
import { TaskQuickView } from "@/components/tasks/task-quick-view";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn, formatThaiDate, formatTime } from "@/lib/utils";

const KIND_LABEL: Record<CalEvent["kind"], string> = { meeting: "ประชุม", training: "อบรม/เทรนนิ่ง", deploy: "Deploy" };

type CalTask = Task & { assignee?: { id: string; name: string | null; image: string | null } | null };
export type CalEvent = { id: string; title: string; kind: "meeting" | "training" | "deploy"; startAt: string; link: string | null };

const EVENT_STYLE: Record<CalEvent["kind"], string> = {
  meeting: "bg-sky-500/15 text-sky-700 dark:text-sky-200 hover:bg-sky-500/25",
  training: "bg-violet-500/15 text-violet-700 dark:text-violet-200 hover:bg-violet-500/25",
  deploy: "bg-orange-500/15 text-orange-700 dark:text-orange-200 hover:bg-orange-500/25",
};

const statusDot: Record<string, string> = {
  TODO: "bg-zinc-400",
  IN_PROGRESS: "bg-amber-400",
  BLOCKED: "bg-red-400",
  DONE: "bg-emerald-400",
  CANCELLED: "bg-zinc-600",
};

// Whole-project calendar for the Summary tab: shows tasks (by due date) +
// meetings / trainings together so you see everything related to the project.
export function ProjectCalendar({ slug, tasks, events = [] }: { slug: string; tasks: CalTask[]; events?: CalEvent[] }) {
  const [anchor, setAnchor] = useState<Date>(() => new Date());
  const [view, setView] = useState<"month" | "week">("month");
  const [quickId, setQuickId] = useState<string | null>(null);
  const [noDueOpen, setNoDueOpen] = useState(false);
  const [evt, setEvt] = useState<CalEvent | null>(null);
  const today = new Date();
  const noDueTasks = tasks.filter((t) => !t.dueDate);

  const days =
    view === "month"
      ? eachDayOfInterval({
          start: startOfWeek(startOfMonth(anchor), { weekStartsOn: 0 }),
          end: addWeeks(startOfWeek(endOfMonth(anchor), { weekStartsOn: 0 }), 1),
        }).slice(0, 42)
      : eachDayOfInterval({ start: startOfWeek(anchor, { weekStartsOn: 0 }), end: addDays(startOfWeek(anchor, { weekStartsOn: 0 }), 6) });

  const headerLabel =
    view === "month"
      ? format(anchor, "MMMM yyyy")
      : (() => {
          const s = startOfWeek(anchor, { weekStartsOn: 0 });
          return `${format(s, "d MMM")} – ${format(addDays(s, 6), "d MMM yyyy")}`;
        })();

  const cellMin = view === "month" ? "min-h-[92px]" : "min-h-[420px]";
  const maxItems = view === "month" ? 4 : 30;
  const noDate = tasks.filter((t) => !t.dueDate).length;
  const step = (dir: number) => setAnchor((d) => (view === "month" ? addMonths(d, dir) : addWeeks(d, dir)));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><CalIcon className="size-4 text-sky-600 dark:text-sky-300" /> ปฏิทินโปรเจกต์ · {headerLabel}</h3>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-tint/10 bg-tint/5 p-0.5">
            <button type="button" onClick={() => setView("month")} className={cn("rounded-md px-2.5 py-1 text-xs transition", view === "month" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>เดือน</button>
            <button type="button" onClick={() => setView("week")} className={cn("rounded-md px-2.5 py-1 text-xs transition", view === "week" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>สัปดาห์</button>
          </div>
          <button type="button" onClick={() => setAnchor(new Date())} className="rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-xs text-muted-foreground hover:bg-tint/10">วันนี้</button>
          <button type="button" onClick={() => step(-1)} className="rounded-md border border-tint/10 bg-tint/5 p-1 text-muted-foreground hover:bg-tint/10"><ChevronLeft className="size-4" /></button>
          <button type="button" onClick={() => step(1)} className="rounded-md border border-tint/10 bg-tint/5 p-1 text-muted-foreground hover:bg-tint/10"><ChevronRight className="size-4" /></button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-tint/10 bg-tint/10">
        {["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map((d) => (
          <div key={d} className="bg-card/60 py-1.5 text-center text-[11px] font-medium text-muted-foreground">{d}</div>
        ))}
        {days.map((day) => {
          const dayTasks = tasks.filter((t) => t.dueDate && isSameDay(t.dueDate, day));
          const dayEvents = events.filter((e) => isSameDay(new Date(e.startAt), day));
          const dimmed = view === "month" && !isSameMonth(day, anchor);
          const isToday = isSameDay(day, today);
          return (
            <div key={day.toISOString()} className={cn(cellMin, "bg-card/40 p-1", dimmed && "opacity-40")}>
              <div className={cn("mb-1 text-right text-[10px]", isToday ? "font-bold text-sky-600 dark:text-sky-300" : "text-muted-foreground")}>
                {view === "week" ? format(day, "d MMM") : format(day, "d")}
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 2).map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setEvt(e)}
                    title={e.title}
                    className={cn("flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[10px]", EVENT_STYLE[e.kind])}
                  >
                    {e.kind === "training" ? <GraduationCap className="size-2.5 shrink-0" /> : e.kind === "deploy" ? <Rocket className="size-2.5 shrink-0" /> : <Users className="size-2.5 shrink-0" />}
                    <span className="truncate">{e.title}</span>
                  </button>
                ))}
                {dayTasks.slice(0, Math.max(0, maxItems - Math.min(2, dayEvents.length))).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setQuickId(t.id)}
                    title={t.title}
                    className="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[10px] text-foreground hover:bg-tint/10"
                  >
                    <span className={cn("size-1.5 shrink-0 rounded-full", statusDot[t.status] ?? "bg-zinc-400")} />
                    <span className="truncate">{t.title}</span>
                  </button>
                ))}
                {dayTasks.length + dayEvents.length > maxItems && (
                  <div className="px-1 text-[9px] text-muted-foreground">+{dayTasks.length + dayEvents.length - maxItems}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1"><Users className="size-3 text-sky-600 dark:text-sky-300" /> ประชุม</span>
        <span className="flex items-center gap-1"><GraduationCap className="size-3 text-violet-600 dark:text-violet-300" /> อบรม</span>
        <span className="flex items-center gap-1"><Rocket className="size-3 text-orange-600 dark:text-orange-300" /> deploy</span>
        <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-amber-400" /> งาน (ตามกำหนดส่ง)</span>
        {noDate > 0 && (
          <button
            type="button"
            onClick={() => setNoDueOpen(true)}
            className="rounded text-muted-foreground underline-offset-2 transition hover:text-foreground hover:underline"
          >
            · {noDate} งานไม่มีกำหนดส่ง
          </button>
        )}
      </div>

      <TaskQuickView taskId={quickId} open={quickId !== null} onOpenChange={(o) => { if (!o) setQuickId(null); }} />

      <Dialog open={noDueOpen} onOpenChange={setNoDueOpen}>
        <DialogContent aria-describedby={undefined} className="max-h-[80dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base">งานที่ยังไม่มีกำหนดส่ง ({noDueTasks.length})</DialogTitle>
          </DialogHeader>
          {noDueTasks.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">ไม่มี</p>
          ) : (
            <ul className="divide-y divide-tint/5">
              {noDueTasks.map((t) => (
                <li key={t.id} className="flex items-center gap-2 py-2">
                  <span className={cn("size-1.5 shrink-0 rounded-full", statusDot[t.status] ?? "bg-zinc-400")} />
                  <button
                    type="button"
                    onClick={() => { setNoDueOpen(false); setQuickId(t.id); }}
                    className="min-w-0 flex-1 truncate text-left text-sm text-foreground hover:text-foreground"
                    title={t.title}
                  >
                    {t.title}
                  </button>
                  {t.assignee?.name && <span className="shrink-0 text-[11px] text-muted-foreground">{t.assignee.name}</span>}
                  <Link
                    href={taskHref(t.id, slug)}
                    className="shrink-0 rounded p-1 text-muted-foreground transition hover:bg-tint/10 hover:text-foreground"
                    title="เปิดเต็มหน้า"
                  >
                    <ExternalLink className="size-3.5" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      {/* Event detail (meeting / training / deploy) */}
      <Dialog open={evt !== null} onOpenChange={(o) => { if (!o) setEvt(null); }}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-md">
          {evt && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  {evt.kind === "training" ? <GraduationCap className="size-4 text-violet-600 dark:text-violet-300" /> : evt.kind === "deploy" ? <Rocket className="size-4 text-orange-600 dark:text-orange-300" /> : <Users className="size-4 text-sky-600 dark:text-sky-300" />}
                  {evt.title}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", EVENT_STYLE[evt.kind])}>{KIND_LABEL[evt.kind]}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CalIcon className="size-4 text-muted-foreground" />
                  {formatThaiDate(evt.startAt)} · {formatTime(evt.startAt)} น.
                </div>
                {evt.link && (
                  <a href={evt.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-3 py-1.5 text-xs text-sky-600 dark:text-sky-300 transition hover:bg-tint/10">
                    <ExternalLink className="size-3.5" /> เปิดลิงก์
                  </a>
                )}
                {evt.kind === "deploy" && (
                  <Link href={`/projects/${slug}/deploy`} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
                    ดูรายละเอียดรอบ Deploy ในแท็บ Deploy →
                  </Link>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
