"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Plus, Play, Check, CircleSlash, RotateCcw, AlertTriangle } from "lucide-react";
import { formatTime } from "@/lib/utils";
import { format, isSameDay } from "date-fns";
import { th } from "date-fns/locale";
import { taskHref } from "@/lib/tasks/href";

type Event = {
  id: string;
  taskId: string | null;
  projectSlug?: string | null;
  title: string | null;
  kind: "created" | "started" | "done" | "blocked" | "cancelled" | "todo";
  at: string | Date;
};

const KIND_META: Record<Event["kind"], { icon: React.ElementType; tone: string; label: string }> = {
  created: { icon: Plus, tone: "text-sky-600 dark:text-sky-300 bg-sky-500/10 border-sky-500/30", label: "สร้าง" },
  started: { icon: Play, tone: "text-amber-600 dark:text-amber-300 bg-amber-500/10 border-amber-500/30", label: "เริ่มทำ" },
  done: { icon: Check, tone: "text-emerald-600 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/30", label: "เสร็จ" },
  blocked: { icon: AlertTriangle, tone: "text-orange-600 dark:text-orange-300 bg-orange-500/10 border-orange-500/30", label: "บล็อก" },
  cancelled: { icon: CircleSlash, tone: "text-muted-foreground bg-zinc-500/10 border-zinc-500/30", label: "ยกเลิก" },
  todo: { icon: RotateCcw, tone: "text-muted-foreground bg-zinc-500/10 border-zinc-500/30", label: "ย้อน TODO" },
};

export function ActivityTimeline({ events }: { events: Event[] }) {
  const [filter, setFilter] = useState<"all" | "done" | "created">("all");

  const filtered = useMemo(() => {
    return events
      .map((e) => ({ ...e, at: e.at instanceof Date ? e.at : new Date(e.at) }))
      .filter((e) => filter === "all" || e.kind === filter);
  }, [events, filter]);

  // Group by day
  const days = useMemo(() => {
    const groups: { date: Date; events: typeof filtered }[] = [];
    for (const e of filtered) {
      const last = groups[groups.length - 1];
      if (!last || !isSameDay(last.date, e.at)) {
        groups.push({ date: e.at, events: [e] });
      } else {
        last.events.push(e);
      }
    }
    return groups;
  }, [filtered]);

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-0">
        <div className="flex items-center justify-between border-b border-tint/10 px-4 py-3">
          <h3 className="text-sm font-semibold">Activity ({filtered.length})</h3>
          <div className="flex rounded-md border border-tint/10 p-0.5">
            {[
              { v: "all", l: "ทั้งหมด" },
              { v: "done", l: "เสร็จ" },
              { v: "created", l: "สร้าง" },
            ].map((t) => (
              <button
                key={t.v}
                onClick={() => setFilter(t.v as typeof filter)}
                className={cn(
                  "rounded px-2.5 py-1 text-xs transition",
                  filter === t.v ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground",
                )}
              >
                {t.l}
              </button>
            ))}
          </div>
        </div>

        {days.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">ไม่มีกิจกรรมใน 30 วันล่าสุด</p>
        ) : (
          <div className="max-h-[520px] overflow-y-auto">
            {days.map((day) => (
              <div key={day.date.toISOString()}>
                <div className="sticky top-0 z-10 bg-card/90 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">
                  {format(day.date, "EEEE d MMMM", { locale: th })}
                </div>
                <div className="space-y-0.5 px-2 py-2">
                  {day.events.map((e) => (
                    <EventRow key={e.id} event={e} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function EventRow({ event }: { event: Event & { at: Date } }) {
  const meta = KIND_META[event.kind];
  const Icon = meta.icon;
  const body = (
    <div className="flex items-center gap-3 rounded-md px-2 py-1.5 transition hover:bg-tint/5">
      <div className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border", meta.tone)}>
        <Icon className="size-3" />
      </div>
      <span className={cn("w-14 shrink-0 text-[10px] font-semibold uppercase tracking-wider", meta.tone.split(" ")[0])}>
        {meta.label}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">
        {event.title ?? <span className="italic text-muted-foreground">(ไม่มีชื่องาน)</span>}
      </span>
      <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
        {formatTime(event.at)}
      </span>
    </div>
  );

  return event.taskId ? (
    <Link href={taskHref(event.taskId, event.projectSlug)} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}
