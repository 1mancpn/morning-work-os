"use client";

import { useTransition } from "react";
import Link from "next/link";
import type { Task } from "@prisma/client";
import { updateTaskStatus } from "@/lib/actions/tasks";
import { descToText } from "@/lib/desc-text";
import { Button } from "@/components/ui/button";
import {
  Play,
  Check,
  Clock,
  Target,
  AlertTriangle,
  Hourglass,
  PartyPopper,
  ArrowUpRight,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { taskHref } from "@/lib/task-href";

const priorityStyle: Record<string, { ring: string; dot: string; label: string; gradient: string; glow: string }> = {
  URGENT: {
    ring: "ring-red-500/30",
    dot: "bg-red-500",
    label: "text-red-700 dark:text-red-200 bg-red-500/15 border-red-500/30",
    gradient: "from-red-500/20 via-rose-500/5 to-transparent",
    glow: "radial-gradient(circle, oklch(0.7 0.2 25 / 25%), transparent 70%)",
  },
  HIGH: {
    ring: "ring-amber-500/30",
    dot: "bg-amber-500",
    label: "text-amber-700 dark:text-amber-200 bg-amber-500/15 border-amber-500/30",
    gradient: "from-amber-500/20 via-orange-500/5 to-transparent",
    glow: "radial-gradient(circle, oklch(0.75 0.18 60 / 22%), transparent 70%)",
  },
  MEDIUM: {
    ring: "ring-sky-500/20",
    dot: "bg-sky-500",
    label: "text-sky-700 dark:text-sky-200 bg-sky-500/15 border-sky-500/30",
    gradient: "from-sky-500/15 via-cyan-500/5 to-transparent",
    glow: "radial-gradient(circle, oklch(0.7 0.15 230 / 18%), transparent 70%)",
  },
  LOW: {
    ring: "ring-zinc-500/15",
    dot: "bg-zinc-500",
    label: "text-muted-foreground bg-zinc-500/10 border-zinc-500/20",
    gradient: "from-zinc-500/10 via-zinc-500/5 to-transparent",
    glow: "radial-gradient(circle, oklch(0.6 0.05 240 / 12%), transparent 70%)",
  },
};

function formatDue(d: Date) {
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  const minsDiff = Math.floor(diff / 60000);
  const absMins = Math.abs(minsDiff);
  if (absMins < 60) return `${minsDiff < 0 ? "เลย " : "อีก "}${absMins} นาที`;
  const hrs = Math.floor(absMins / 60);
  if (hrs < 24) return `${minsDiff < 0 ? "เลย " : "อีก "}${hrs} ชั่วโมง`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${minsDiff < 0 ? "เลย " : "อีก "}${days} วัน`;
  return d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });
}

export function FocusTaskCard({ task }: { task: (Task & { project?: { slug: string } | null }) | null }) {
  const [pending, start] = useTransition();

  if (!task) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-tint/[0.02] to-transparent p-8 text-center">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_top,_oklch(0.75_0.18_150_/_15%)_0%,_transparent_60%)]" />
        <PartyPopper className="relative mx-auto size-12 text-emerald-600 dark:text-emerald-300" />
        <h3 className="relative mt-3 text-xl font-semibold">งานวันนี้เคลียร์แล้ว</h3>
        <p className="relative mt-1 text-sm text-muted-foreground">พักหายใจ ชงกาแฟสักแก้ว ☕ หรือช่วยเพื่อนในทีม</p>
      </div>
    );
  }

  const handle = (status: "IN_PROGRESS" | "DONE") => {
    start(async () => {
      try {
        await updateTaskStatus(task.id, status);
        if (status === "DONE") toast.success("เยี่ยม! งานเสร็จแล้ว 🎉");
        else toast.success("ลุยเลย 💪");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "DONE";
  const inProgress = task.status === "IN_PROGRESS";
  const ps = priorityStyle[task.priority];

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border bg-gradient-to-br p-6 transition-all",
        ps.gradient,
        isOverdue ? "border-red-500/40 ring-1 ring-red-500/30" : `border-tint/10 ring-1 ${ps.ring}`,
      )}
    >
      {/* Priority accent stripe (left side) */}
      <div className={cn("absolute inset-y-0 left-0 w-1", ps.dot)} />

      {/* Glow */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full blur-3xl"
        style={{ background: ps.glow }}
      />

      <div className="relative pl-3">
        {/* Top row: label + meta badges */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-tint/10 bg-tint/5 px-3 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur">
            <Target className="size-3 text-amber-600 dark:text-amber-300" />
            Focus วันนี้
          </div>
          <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider", ps.label)}>
            <span className={cn("size-1.5 rounded-full", ps.dot)} />
            {task.priority}
          </span>
          {isOverdue && (
            <span className="inline-flex animate-pulse items-center gap-1 rounded-full border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-red-700 dark:text-red-200">
              <AlertTriangle className="size-3" />
              เกินกำหนด
            </span>
          )}
          {inProgress && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-200">
              <Zap className="size-3" />
              กำลังทำ
            </span>
          )}
        </div>

        {/* Title */}
        <Link href={taskHref(task.id, task.project?.slug)} className="inline-flex items-start gap-2 group/title">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight transition-colors group-hover/title:text-foreground md:text-[26px]">
            {task.title}
          </h2>
          <ArrowUpRight className="mt-1.5 size-4 shrink-0 text-muted-foreground opacity-0 transition group-hover/title:opacity-100" />
        </Link>

        {descToText(task.description) && (
          <p className="mt-2 line-clamp-2 max-w-2xl whitespace-pre-line text-sm text-muted-foreground">{descToText(task.description)}</p>
        )}

        {/* Meta inline pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
          {task.dueDate && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2 py-1",
                isOverdue
                  ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200"
                  : "border-tint/10 bg-tint/5 text-muted-foreground",
              )}
            >
              <Clock className="size-3" />
              {formatDue(new Date(task.dueDate))}
              <span className="text-muted-foreground">·</span>
              <span className="font-mono">
                {new Date(task.dueDate).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </span>
            </span>
          )}
          {task.estimatedMinutes && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-muted-foreground">
              <Hourglass className="size-3" /> ~{task.estimatedMinutes} นาที
            </span>
          )}
          {task.sourceRef && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 font-mono text-muted-foreground">
              {task.sourceRef}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-muted-foreground">
            {task.source}
          </span>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {task.status === "TODO" && (
            <Button onClick={() => handle("IN_PROGRESS")} disabled={pending} size="lg" className="gap-2 shadow-lg shadow-amber-500/10">
              <Play className="size-4" />
              เริ่มเลย
            </Button>
          )}
          {task.status === "IN_PROGRESS" && (
            <Button onClick={() => handle("DONE")} disabled={pending} size="lg" className="gap-2 bg-emerald-500/90 shadow-lg shadow-emerald-500/20 hover:bg-emerald-500">
              <Check className="size-4" />
              ทำเสร็จ
            </Button>
          )}
          <Link href={taskHref(task.id, task.project?.slug)}>
            <Button variant="outline" size="lg" className="border-tint/15 bg-tint/5 hover:bg-tint/10">
              ดูรายละเอียด
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
