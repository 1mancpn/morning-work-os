"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Flag,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Search,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  UserMinus,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { format, isToday, isTomorrow } from "date-fns";
import { th } from "date-fns/locale";

const PRIORITY_META: Record<string, { dot: string }> = {
  URGENT: { dot: "bg-red-500" },
  HIGH: { dot: "bg-amber-500" },
  MEDIUM: { dot: "bg-sky-500" },
  LOW: { dot: "bg-zinc-500" },
};

export type TaskPreview = {
  id: string;
  title: string;
  priority: string;
  dueDate: string | null;
  status: string;
};

export type PersonData = {
  user: { id: string; name: string | null; email: string; image: string | null; position: string | null };
  stats: {
    total: number;
    done: number;
    inProgress: number;
    todo: number;
    blocked: number;
    overdue: number;
    rate: number;
    urgent: number;
  };
  urgent: TaskPreview[];
  inProgressTasks: TaskPreview[];
  hasAlert: boolean;
  isIdle: boolean;
};

type SortKey = "alerts" | "active" | "completion" | "overdue" | "name";

export function TasksOverviewList({ people }: { people: PersonData[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("alerts");
  const [showEmpty, setShowEmpty] = useState(false);

  const { withTasks, empty } = useMemo(() => {
    const withTasks: PersonData[] = [];
    const empty: PersonData[] = [];
    for (const p of people) {
      if (p.stats.total === 0) empty.push(p);
      else withTasks.push(p);
    }
    return { withTasks, empty };
  }, [people]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (p: PersonData) => {
      if (!q) return true;
      if (p.user.name?.toLowerCase().includes(q)) return true;
      if (p.user.email.toLowerCase().includes(q)) return true;
      if (p.user.position?.toLowerCase().includes(q)) return true;
      if (p.urgent.some((t) => t.title.toLowerCase().includes(q))) return true;
      if (p.inProgressTasks.some((t) => t.title.toLowerCase().includes(q))) return true;
      return false;
    };

    const w = withTasks.filter(match).slice();
    const e = empty.filter(match).slice();

    w.sort((a, b) => {
      switch (sort) {
        case "alerts":
          // alerts first, then idle, then others; within groups by overdue+urgent desc
          return groupWeight(b) - groupWeight(a) || (b.stats.overdue + b.stats.urgent) - (a.stats.overdue + a.stats.urgent);
        case "active":
          return b.stats.inProgress - a.stats.inProgress;
        case "completion":
          return b.stats.rate - a.stats.rate;
        case "overdue":
          return b.stats.overdue - a.stats.overdue;
        case "name":
          return (a.user.name ?? a.user.email).localeCompare(b.user.name ?? b.user.email, "th");
      }
    });
    return { withTasks: w, empty: e };
  }, [withTasks, empty, query, sort]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาชื่อ ตำแหน่ง หรือชื่องาน..."
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ArrowUpDown className="size-3" /> เรียง:
          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger size="sm" className="h-8 w-[130px] bg-tint/[0.04] text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="alerts">Alerts ก่อน</SelectItem>
              <SelectItem value="active">ทำอยู่เยอะ</SelectItem>
              <SelectItem value="completion">% เสร็จสูง</SelectItem>
              <SelectItem value="overdue">ค้างเยอะ</SelectItem>
              <SelectItem value="name">ชื่อ A-Z</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <span className="text-xs font-mono text-muted-foreground">
          {filtered.withTasks.length + filtered.empty.length} / {people.length}
        </span>
      </div>

      {/* Person cards */}
      {filtered.withTasks.length === 0 && filtered.empty.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center">
          <CheckCircle2 className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            {query ? `ไม่พบใครที่ตรงกับ "${query}"` : "ไม่มีคนที่ตรงเงื่อนไข 🎉"}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.withTasks.map((p) => (
              <PersonCard key={p.user.id} data={p} />
            ))}
          </div>

          {/* Empty tasks collapse */}
          {filtered.empty.length > 0 && (
            <div className="mt-5 overflow-hidden rounded-xl border border-tint/5 bg-tint/[0.01]">
              <button
                type="button"
                onClick={() => setShowEmpty((v) => !v)}
                className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-muted-foreground transition hover:bg-tint/[0.02]"
              >
                <UserMinus className="size-4 text-muted-foreground" />
                <span className="flex-1">
                  ไม่มีงาน assigned ({filtered.empty.length} คน)
                </span>
                <ChevronDown
                  className={cn("size-4 transition-transform", showEmpty && "rotate-180")}
                />
              </button>
              {showEmpty && (
                <div className="divide-y divide-tint/5 border-t border-tint/5">
                  {filtered.empty.map((p) => (
                    <Link
                      key={p.user.id}
                      href={`/ceo/people/${p.user.id}`}
                      className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-tint/[0.02]"
                    >
                      <Avatar className="size-7">
                        {p.user.image && <AvatarImage src={p.user.image} />}
                        <AvatarFallback className="bg-muted text-xs">
                          {p.user.name?.[0] ?? "?"}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate">{p.user.name ?? p.user.email}</span>
                      <span className="truncate text-[11px] text-muted-foreground">
                        {p.user.position}
                      </span>
                      <ChevronRight className="ml-auto size-3 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function groupWeight(p: PersonData): number {
  if (p.hasAlert) return 3;
  if (p.isIdle) return 2;
  if (p.stats.total > 0) return 1;
  return 0;
}

function PersonCard({ data }: { data: PersonData }) {
  const { user, stats, urgent, inProgressTasks, hasAlert, isIdle } = data;

  const cardTone = hasAlert
    ? "border-amber-500/20 from-amber-500/[0.04]"
    : isIdle
      ? "border-sky-500/20 from-sky-500/[0.04]"
      : "border-tint/10 from-tint/[0.04]";

  const rateColor =
    stats.rate >= 70
      ? "text-emerald-600 dark:text-emerald-300"
      : stats.rate >= 40
        ? "text-amber-600 dark:text-amber-300"
        : "text-muted-foreground";

  const shownTasks = [
    ...urgent.slice(0, 2),
    ...inProgressTasks.filter((t) => !urgent.find((u) => u.id === t.id)).slice(0, 2),
  ].slice(0, 2);

  return (
    <Card
      className={cn(
        "group h-full border bg-gradient-to-br via-tint/[0.02] to-transparent transition-all hover:border-tint/20",
        cardTone,
      )}
    >
      <CardContent className="space-y-4 p-5">
        {/* Header: avatar + name + status */}
        <div className="flex items-center gap-3">
          <Avatar className="size-12 shrink-0">
            {user.image && <AvatarImage src={user.image} />}
            <AvatarFallback className="bg-muted">{user.name?.[0] ?? "?"}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <Link href={`/ceo/people/${user.id}`} className="hover:underline">
              <div className="truncate font-semibold">{user.name ?? user.email}</div>
            </Link>
            <div className="truncate text-xs text-muted-foreground">
              {user.position ?? user.email}
            </div>
          </div>
          {hasAlert ? (
            <Badge
              variant="outline"
              className="shrink-0 border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200"
            >
              <AlertTriangle className="mr-1 size-3" /> ต้องดู
            </Badge>
          ) : isIdle ? (
            <Badge
              variant="outline"
              className="shrink-0 border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200"
            >
              <Clock className="mr-1 size-3" /> ยังไม่เริ่ม
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="shrink-0 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"
            >
              <CheckCircle2 className="mr-1 size-3" /> ปกติ
            </Badge>
          )}
        </div>

        {/* Mini stats: 4 columns (2-up on small phones) */}
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          <MiniStat label="เสร็จ" value={stats.done} tone="emerald" />
          <MiniStat label="ทำอยู่" value={stats.inProgress} tone="amber" />
          <MiniStat label="รอ" value={stats.todo} tone="sky" />
          <MiniStat
            label="ค้าง"
            value={stats.overdue}
            tone={stats.overdue > 0 ? "red" : "zinc"}
          />
        </div>

        {/* Progress + total */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">{stats.total} งานทั้งหมด</span>
            <span className={cn("font-mono font-semibold tabular-nums", rateColor)}>
              {stats.rate}%
            </span>
          </div>
          <Progress value={stats.rate} className="h-1.5" />
        </div>

        {/* In-progress tasks (max 2) */}
        {shownTasks.length > 0 && (
          <div className="space-y-1.5 border-t border-tint/5 pt-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              งานที่ดำเนินการอยู่
            </div>
            <div className="space-y-1">
              {shownTasks.map((t) => (
                <TaskLine key={t.id} task={t} />
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end pt-1 text-xs text-muted-foreground group-hover:text-muted-foreground">
          <Link href={`/ceo/people/${user.id}`} className="inline-flex items-center gap-1">
            ดูทั้งหมด <ArrowRight className="size-3" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "emerald" | "amber" | "sky" | "red" | "zinc";
}) {
  const tones = {
    emerald: "text-emerald-600 dark:text-emerald-300",
    amber: "text-amber-600 dark:text-amber-300",
    sky: "text-sky-600 dark:text-sky-300",
    red: "text-red-600 dark:text-red-300",
    zinc: "text-muted-foreground",
  };
  return (
    <div className="rounded border border-tint/5 bg-tint/[0.02] py-1.5">
      <div className={cn("text-base font-semibold tabular-nums", tones[tone])}>
        {value}
      </div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

function TaskLine({ task }: { task: TaskPreview }) {
  const p = PRIORITY_META[task.priority] ?? PRIORITY_META.MEDIUM;
  const due = task.dueDate ? new Date(task.dueDate) : null;
  const isOverdue = due && due < new Date() && task.status !== "DONE";
  const isDueToday = due && isToday(due);
  const isDueTomorrow = due && isTomorrow(due);
  const dueLabel = due
    ? isOverdue
      ? "เกินกำหนด"
      : isDueToday
        ? "วันนี้"
        : isDueTomorrow
          ? "พรุ่งนี้"
          : format(due, "d MMM", { locale: th })
    : null;

  return (
    <div className="flex items-center gap-2 text-xs">
      <span className={cn("size-1.5 shrink-0 rounded-full", p.dot)} />
      {task.priority === "URGENT" && (
        <Flag className="size-3 shrink-0 text-red-600 dark:text-red-400" />
      )}
      <div className="min-w-0 flex-1 truncate text-muted-foreground">{task.title}</div>
      {dueLabel && (
        <span
          className={cn(
            "shrink-0 rounded px-1.5 py-0.5 text-[10px] tabular-nums",
            isOverdue
              ? "bg-red-500/15 font-semibold text-red-600 dark:text-red-300"
              : isDueToday
                ? "bg-amber-500/15 font-semibold text-amber-600 dark:text-amber-300"
                : "text-muted-foreground",
          )}
        >
          {isOverdue ? "⏰ " : ""}{dueLabel}
        </span>
      )}
    </div>
  );
}
