"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Rocket, Wrench, Hammer, Sun, Moon } from "lucide-react";
import { descToText, linkifyHtml } from "@/lib/tasks/desc-text";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeRehypePlugins } from "@/lib/safe-markdown";
import { markdownImg } from "@/components/common/zoomable-image";
import { cn } from "@/lib/utils";

// Shared status/priority/phase metadata + small presentational helpers for the
// public share board, reused by the board, the table, the cards, and the top bar.

export const PRIORITY: Record<string, { label: string; cls: string }> = {
  LOW: { label: "ต่ำ", cls: "border-zinc-400/40 bg-zinc-400/10 text-zinc-600 dark:text-zinc-300" },
  MEDIUM: { label: "ปานกลาง", cls: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300" },
  HIGH: { label: "สูง", cls: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300" },
  URGENT: { label: "ด่วนมาก", cls: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300" },
};

export const STATUS: Record<string, { label: string; cls: string }> = {
  TODO: { label: "รอเริ่ม", cls: "border-zinc-400/40 bg-zinc-400/10 text-zinc-600 dark:text-zinc-300" },
  IN_PROGRESS: { label: "กำลังทำ", cls: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300" },
  BLOCKED: { label: "ติดปัญหา", cls: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300" },
  DONE: { label: "เสร็จ", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
  CANCELLED: { label: "ยกเลิก", cls: "border-zinc-400/30 bg-zinc-400/5 text-muted-foreground line-through" },
};
export const STATUS_ORDER = ["IN_PROGRESS", "TODO", "BLOCKED", "DONE", "CANCELLED"];
// Status grouping for the customer view — active work first, finished work last.
export const STATUS_GROUPS = [
  { key: "IN_PROGRESS", label: "กำลังทำ", dot: "bg-sky-500" },
  { key: "BLOCKED", label: "ติดปัญหา", dot: "bg-red-500" },
  { key: "TODO", label: "รอเริ่ม", dot: "bg-zinc-400" },
  { key: "DONE", label: "เสร็จแล้ว", dot: "bg-emerald-500" },
  { key: "CANCELLED", label: "ยกเลิก", dot: "bg-zinc-500" },
];
export const PHASE: Record<string, { label: string; icon: typeof Hammer; cls: string }> = {
  DEV: { label: "กำลังพัฒนา", icon: Hammer, cls: "text-amber-600 dark:text-amber-300" },
  GOLIVE: { label: "Go-live แล้ว", icon: Rocket, cls: "text-emerald-600 dark:text-emerald-300" },
  MA: { label: "ดูแลรักษา (MA)", icon: Wrench, cls: "text-violet-600 dark:text-violet-300" },
};

// Theme-aware prose for rendering Tiptap-HTML / markdown task descriptions on the
// public share page. Mirrors the in-app renderer but uses `dark:prose-invert`
// instead of forcing dark, so it reads well in both light and dark mode.
const proseClsShare =
  "prose prose-sm dark:prose-invert max-w-none break-words prose-p:my-1.5 prose-a:text-sky-600 dark:prose-a:text-sky-300 prose-a:break-all prose-headings:mt-2 prose-li:my-0.5 prose-img:rounded-lg [&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pl-0 [&_ul[data-type=taskList]_li]:flex [&_ul[data-type=taskList]_li]:items-start [&_ul[data-type=taskList]_li]:gap-2 [&_input[type=checkbox]]:mt-1 [&_input[type=checkbox]]:accent-emerald-500";

// Read-only renderer for a task description (handles both Tiptap HTML and legacy
// markdown, turns bare URLs into links, and shows checklists as real checkboxes).
export function ShareDescription({ html }: { html: string | null }) {
  // linkifyHtml is a no-op during SSR; defer it until after mount so the first
  // client render matches the server markup (avoids a hydration mismatch).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!descToText(html)) return null;
  const content = mounted ? linkifyHtml(html) : (html ?? "");
  return (
    <div className={proseClsShare}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={safeRehypePlugins}
        components={{
          img: markdownImg("my-1.5 max-h-72 rounded-lg border border-tint/10"),
          input: ({ checked }) => <input type="checkbox" defaultChecked={!!checked} disabled className="accent-emerald-500" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

/** Silently re-pull server-component data on an interval; pauses while the tab is hidden. */
export function useAutoRefresh(intervalMs: number) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => { if (!document.hidden) router.refresh(); };
    const id = setInterval(tick, intervalMs);
    const onVisible = () => { if (!document.hidden) router.refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
  }, [router, intervalMs]);
}

function relTime(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 45) return "เมื่อสักครู่";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} นาทีที่แล้ว`;
  return `${Math.floor(m / 60)} ชม.ที่แล้ว`;
}

export function LiveBadge({ fetchedAt }: { fetchedAt: string }) {
  const [ago, setAgo] = useState("เมื่อสักครู่");
  useEffect(() => {
    const base = Date.parse(fetchedAt);
    const update = () => setAgo(relTime(Date.now() - base));
    update();
    const id = setInterval(update, 10000);
    return () => clearInterval(id);
  }, [fetchedAt]);
  return (
    <span
      title={`อัปเดตอัตโนมัติ · ${ago}`}
      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-300"
    >
      <span className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
        <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
      </span>
      <span className="hidden sm:inline">อัปเดตสด · </span>{ago}
    </span>
  );
}

export function ShareThemeToggle() {
  // Guest viewers have no account, so just flip the local theme (next-themes persists to localStorage).
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "สลับเป็นโหมดสว่าง" : "สลับเป็นโหมดมืด"}
      title={isDark ? "โหมดสว่าง" : "โหมดมืด"}
      className="inline-flex size-9 items-center justify-center rounded-lg border border-tint/10 text-muted-foreground transition hover:bg-tint/5 hover:text-foreground"
    >
      {!mounted || isDark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  );
}

export function ProgressRing({ pct }: { pct: number }) {
  const r = 32;
  const circ = 2 * Math.PI * r;
  const off = circ - (Math.min(100, Math.max(0, pct)) / 100) * circ;
  return (
    <div className="relative grid size-24 place-items-center">
      <svg viewBox="0 0 80 80" className="size-24 -rotate-90">
        <circle cx="40" cy="40" r={r} strokeWidth="7" className="fill-none stroke-tint/10" />
        <circle cx="40" cy="40" r={r} strokeWidth="7" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={off} className="fill-none stroke-emerald-500 transition-[stroke-dashoffset] duration-700" />
      </svg>
      <span className="absolute tabular-nums text-2xl font-bold text-foreground">
        {pct}<span className="text-sm font-semibold text-muted-foreground">%</span>
      </span>
    </div>
  );
}

export function StatChip({ n, label, dot, active, onClick }: { n: number; label: string; dot: string; active?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-xl border px-3.5 py-3 text-left transition",
        active ? "border-tint/30 bg-tint/[0.07] ring-1 ring-tint/20" : "border-tint/10 bg-tint/[0.02] hover:border-tint/20 hover:bg-tint/[0.04]",
      )}
    >
      <div className="flex items-center gap-1.5">
        <span className={cn("size-2 rounded-full", dot)} />
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <div className="mt-1 tabular-nums text-2xl font-bold text-foreground">{n}</div>
    </button>
  );
}
