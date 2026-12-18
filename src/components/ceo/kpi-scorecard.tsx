import { Card, CardContent } from "@/components/ui/card";
import type { KpiScoreRow, KpiSummaryMeta, KpiWindow } from "@/lib/kpi";
import { AlertTriangle, CheckCircle2, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";

const STATUS_BAR: Record<KpiScoreRow["status"], string> = {
  good: "bg-emerald-500/70",
  warn: "bg-amber-500/70",
  bad: "bg-red-500/70",
  na: "bg-zinc-500/40",
};

const STATUS_DOT: Record<KpiScoreRow["status"], string> = {
  good: "bg-emerald-400",
  warn: "bg-amber-400",
  bad: "bg-red-400",
  na: "bg-zinc-500",
};

const STATUS_TEXT: Record<KpiScoreRow["status"], string> = {
  good: "text-emerald-600 dark:text-emerald-300",
  warn: "text-amber-600 dark:text-amber-300",
  bad: "text-red-600 dark:text-red-300",
  na: "text-muted-foreground",
};

// Plain-Thai metric names + one clear status pill, so non-experts get it at a glance.
const TH_LABEL: Record<string, string> = {
  onTime: "ส่งงานตรงเวลา",
  cycle: "เวลาทำงานเฉลี่ยต่อชิ้น",
  throughput: "จำนวนงานที่ทำเสร็จ",
  goals: "เป้าหมายที่สำเร็จ",
  attendance: "การเข้างาน",
};

const STATUS_PILL: Record<KpiScoreRow["status"], { label: string; cls: string }> = {
  good: { label: "ผ่านเป้า", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
  warn: { label: "ใกล้ถึงเป้า", cls: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300" },
  bad: { label: "ยังไม่ถึงเป้า", cls: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300" },
  na: { label: "ยังไม่มีข้อมูล", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground" },
};

function thName(row: KpiScoreRow) {
  const base = TH_LABEL[row.key] ?? row.label;
  const suffix = row.label.match(/\(([^)]+)\)/)?.[1];
  return suffix ? `${base} (ต่อ${suffix})` : base;
}

function overallTone(p: number) {
  if (p >= 75) return "text-emerald-600 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/[0.05]";
  if (p >= 50) return "text-amber-600 dark:text-amber-300 border-amber-500/30 bg-amber-500/[0.05]";
  return "text-red-600 dark:text-red-300 border-red-500/30 bg-red-500/[0.05]";
}

const WINDOW_OPTIONS: { key: KpiWindow; label: string }[] = [
  { key: "week", label: "สัปดาห์นี้" },
  { key: "month", label: "เดือนนี้" },
  { key: "90d", label: "90 วัน" },
];

export function KpiScorecard({
  rows,
  summary,
  canEdit,
  editHref,
  currentWindow,
  basePath,
  windowLabel,
}: {
  rows: KpiScoreRow[];
  summary: KpiSummaryMeta;
  canEdit?: boolean;
  editHref?: string;
  currentWindow: KpiWindow;
  basePath: string;
  windowLabel: string;
}) {
  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-0">
        {/* Summary header */}
        <div className="flex flex-col gap-3 border-b border-tint/10 px-3 py-3 sm:px-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">KPI Scorecard</h3>
            <div className="flex rounded-md border border-tint/10 p-0.5">
              {WINDOW_OPTIONS.map((w) => (
                <Link
                  key={w.key}
                  href={`${basePath}?window=${w.key}`}
                  scroll={false}
                  className={cn(
                    "rounded px-2 py-1 text-[11px] transition sm:px-2.5 sm:text-xs",
                    currentWindow === w.key
                      ? "bg-tint/10 text-foreground"
                      : "text-muted-foreground hover:text-muted-foreground",
                  )}
                >
                  {w.label}
                </Link>
              ))}
            </div>
            {canEdit && editHref && (
              <Link href={editHref} className="text-xs text-muted-foreground hover:text-foreground sm:ml-auto lg:ml-0">
                แก้ target →
              </Link>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium", overallTone(summary.overallProbability))}>
              <CheckCircle2 className="size-4" />
              <span>ผ่านเป้า <span className="font-bold tabular-nums">{summary.passingCount}/{rows.length}</span> ตัวชี้วัด</span>
            </div>
            {summary.atRiskCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-300"><AlertTriangle className="size-3.5" /> เสี่ยง {summary.atRiskCount}</span>
            )}
          </div>
        </div>

        {/* Rows */}
        <div className="divide-y divide-tint/5">
          {rows.map((r) => (
            <ScoreRow key={r.key} row={r} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function ScoreRow({ row }: { row: KpiScoreRow }) {
  const pill = STATUS_PILL[row.status];
  return (
    <div className="px-3 py-3 sm:px-4">
      {/* line 1: metric name + clear status pill */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[row.status])} />
          <span className="truncate text-sm font-medium text-foreground">{thName(row)}</span>
        </div>
        <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium", pill.cls)}>{pill.label}</span>
      </div>

      {/* line 2: ทำได้ X · เป้า Y  (plain language) */}
      <div className="mt-1.5 flex items-center gap-2 pl-4 text-xs">
        <span className="text-muted-foreground">ทำได้ <span className={cn("text-sm font-semibold tabular-nums", STATUS_TEXT[row.status])}>{row.actual}</span></span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">เป้า {row.target}</span>
      </div>

      {/* progress bar */}
      <div className="mt-1.5 pl-4">
        <div className="h-1.5 overflow-hidden rounded-full bg-tint/5">
          <div className={cn("h-full rounded-full transition-all", STATUS_BAR[row.status])} style={{ width: `${Math.min(100, row.progressPct)}%` }} />
        </div>
      </div>

      {/* what to do — only when not yet passing */}
      {row.recommendation && row.status !== "good" && (
        <div className="mt-1.5 flex items-start gap-1.5 pl-4 text-[11px] text-muted-foreground">
          <Lightbulb className="mt-0.5 size-3 shrink-0 text-amber-600 dark:text-amber-300" /> {row.recommendation}
        </div>
      )}
    </div>
  );
}
