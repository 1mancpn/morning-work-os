"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Rocket, LayoutGrid, Table2, GanttChartSquare, Network, Boxes, Workflow, Search, ChevronDown, X, type LucideIcon } from "lucide-react";
import { cn, formatThaiDate } from "@/lib/utils";
import { resolveGoLive } from "@/lib/projects/golive";
import { paletteOf } from "@/lib/projects/boards";
import { descToText } from "@/lib/tasks/desc-text";
import { STATUS, STATUS_GROUPS, PHASE, ProgressRing, StatChip, useAutoRefresh } from "@/components/share/share-bits";
import { ShareTopBar } from "@/components/share/share-top-bar";
import { GuestNameBar } from "@/components/share/guest-name-bar";
import { TaskCard } from "@/components/share/task-card";
import { TaskTable } from "@/components/share/task-table";
import { ShareTimeline } from "@/components/share/share-timeline";
import { ShareStructure } from "@/components/share/share-structure";
import { ShareSystemDiagram } from "@/components/share/share-system-diagram";
import { ShareCicdDiagram } from "@/components/share/share-cicd-diagram";
import { ShareSystemPanel } from "@/components/share/share-system-panel";
import type { ShareSysInfoPublic } from "@/lib/projects/share-system-info";
import type { ShareBoardCol, ShareProject, ShareTask } from "@/components/share/share-types";

// Re-export the public API so existing import paths (`@/components/share-board`) keep working.
export { useAutoRefresh } from "@/components/share/share-bits";
export { ShareTopBar } from "@/components/share/share-top-bar";
export { GuestNameBar } from "@/components/share/guest-name-bar";
export { TaskCard } from "@/components/share/task-card";
export type { ShareTask, ShareBoardCol, ShareLinkItem, ShareComment, ShareAttachment, ShareSubtask, ShareReviewItem } from "@/components/share/share-types";

// Execution-order sort: planned start (startedAt ?? createdAt ?? dueDate), then card number.
function planStartMs(t: ShareTask): number {
  const s = t.startedAt ?? t.createdAt ?? t.dueDate;
  const ms = s ? new Date(s).getTime() : NaN;
  return Number.isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms;
}
function codeNum(t: ShareTask): number {
  const m = t.code?.match(/(\d+)\s*$/);
  return m ? parseInt(m[1], 10) : Number.MAX_SAFE_INTEGER;
}

export function ShareBoard({ token, canEdit, project, cols, tasks, fetchedAt, reviewers = [], systemInfo = null }: { token: string; canEdit: boolean; project: ShareProject; cols: ShareBoardCol[]; tasks: ShareTask[]; fetchedAt: string; reviewers?: string[]; systemInfo?: ShareSysInfoPublic | null }) {
  const router = useRouter();
  const [guestName, setGuestName] = useState("");
  useEffect(() => {
    try { setGuestName(localStorage.getItem("shareGuestName") ?? ""); } catch {}
  }, []);
  // Live: silently re-pull the server data on an interval so customers always see the latest.
  useAutoRefresh(12000);

  const [groupBy, setGroupBy] = useState<"status" | "board">("status");
  const [view, setView] = useState<"card" | "table" | "timeline" | "diagram" | "system" | "devops">("card");
  // View tabs — "โครงสร้างระบบ" & "DevOps / CI-CD" only appear when the project has system info.
  const viewTabs: [typeof view, string, LucideIcon][] = [
    ["card", "การ์ด", LayoutGrid],
    ["table", "ตาราง", Table2],
    ["timeline", "ไทม์ไลน์", GanttChartSquare],
    ["diagram", "การทำงาน", Network],
    ...(systemInfo ? [["system", "โครงสร้างระบบ", Boxes] as [typeof view, string, LucideIcon]] : []),
    ...(systemInfo ? [["devops", "DevOps / CI-CD", Workflow] as [typeof view, string, LucideIcon]] : []),
  ];
  const diagramView = view === "timeline" || view === "diagram" || view === "system" || view === "devops";
  // Full-width toggle — fill the whole monitor (24"/27"/anything). Persisted locally.
  const [wide, setWide] = useState(false);
  useEffect(() => { try { setWide(localStorage.getItem("shareWide") === "1"); } catch {} }, []);
  const toggleWide = () => setWide((w) => { const n = !w; try { localStorage.setItem("shareWide", n ? "1" : "0"); } catch {} return n; });
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  // "เสร็จแล้ว" / "ยกเลิก" start collapsed so customers focus on what's still moving.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(["status:DONE", "status:CANCELLED"]));
  const toggleGroup = (key: string) => setCollapsed((prev) => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n; });

  const counts = {
    IN_PROGRESS: tasks.filter((t) => t.status === "IN_PROGRESS").length,
    DONE: tasks.filter((t) => t.status === "DONE").length,
    BLOCKED: tasks.filter((t) => t.status === "BLOCKED").length,
    TODO: tasks.filter((t) => t.status === "TODO").length,
  };
  const active = tasks.filter((t) => t.status !== "CANCELLED").length;
  const pct = active ? Math.round((counts.DONE / active) * 100) : 0;

  // Plain-language one-liner so a customer "gets it" without reading the whole board.
  const summary = active === 0
    ? "ยังไม่มีงานในโปรเจกต์นี้"
    : [
        counts.DONE === active ? `เสร็จครบทั้ง ${active} งานแล้ว` : `เสร็จแล้ว ${counts.DONE} จาก ${active} งาน`,
        counts.IN_PROGRESS ? `กำลังทำอีก ${counts.IN_PROGRESS}` : "",
        counts.BLOCKED ? `ติดปัญหา ${counts.BLOCKED}` : "",
        counts.TODO ? `รอเริ่ม ${counts.TODO}` : "",
      ].filter(Boolean).join(" · ");

  // Apply search + status-chip filter, then group either by status or by board column.
  const q = query.trim().toLowerCase();
  const forceOpen = !!q || !!statusFilter; // expand all groups while filtering so nothing hides
  const visible = useMemo(
    () =>
      tasks
        .filter((t) => {
          if (statusFilter && t.status !== statusFilter) return false;
          if (q && !`${t.title} ${descToText(t.description)}`.toLowerCase().includes(q)) return false;
          return true;
        })
        // เรียงตามลำดับงานจริง (เหมือน timeline): วันเริ่มตามแผน → เลขรหัสการ์ด
        .sort((a, b) => planStartMs(a) - planStartMs(b) || codeNum(a) - codeNum(b) || a.title.localeCompare(b.title, "th")),
    [tasks, q, statusFilter],
  );
  const groups = useMemo(() => {
    if (groupBy === "status") {
      return STATUS_GROUPS
        .map((g) => ({ key: g.key, label: g.label, dot: g.dot, items: visible.filter((t) => t.status === g.key) }))
        .filter((g) => g.items.length > 0);
    }
    const known = new Set(cols.map((c) => c.key));
    const map = new Map<string, ShareTask[]>();
    for (const c of cols) map.set(c.key, []);
    const other: ShareTask[] = [];
    for (const t of visible) {
      if (t.board && known.has(t.board)) map.get(t.board)!.push(t);
      else other.push(t);
    }
    const ordered = cols
      .map((c) => ({ key: c.key, label: c.label, dot: paletteOf(c.color ?? "zinc").dot, items: map.get(c.key)! }))
      .filter((g) => g.items.length > 0);
    if (other.length) ordered.push({ key: "__other", label: "อื่นๆ", dot: paletteOf("zinc").dot, items: other });
    // items keep the plan order from `visible` (map is filled in that order)
    return ordered;
  }, [groupBy, visible, cols]);

  const ph = PHASE[project.phase] ?? PHASE.DEV;
  const PhaseIcon = ph.icon;
  const accent = project.color ?? "#6366f1";

  // Go-live is tracked by the Go-Live task (see @/lib/projects/golive), falling back to the phase-stamp.
  const goLive = useMemo(() => resolveGoLive({ tasks, endDate: project.endDate, goLiveAt: project.goLiveAt }), [tasks, project.endDate, project.goLiveAt]);
  const { isLive, varianceDays: variance } = goLive;
  const goLiveTarget = goLive.target;
  const goLiveActual = goLive.actual;

  return (
    <div className={cn("mx-auto min-h-screen px-4 py-6 sm:px-6", wide ? "max-w-none" : "max-w-5xl")}>
      <ShareTopBar canEdit={canEdit} label={project.label} fetchedAt={fetchedAt} wide={wide} onToggleWide={toggleWide} />

      {/* Hero — project name, phase, and a glance-able progress ring */}
      <section
        className="relative overflow-hidden rounded-2xl border border-tint/10 p-5 sm:p-6"
        style={{ background: `linear-gradient(135deg, ${accent}24, transparent 58%)` }}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              {project.logoUrl ? (
                <img src={project.logoUrl} alt={project.name} className="h-9 w-auto max-w-[180px] shrink-0 rounded-lg border border-tint/10 bg-background/60 object-contain p-1 ring-2 ring-background sm:h-10" />
              ) : (
                <span className="inline-block size-3.5 shrink-0 rounded-full ring-2 ring-background" style={{ background: accent }} />
              )}
              <h1 className="truncate text-2xl font-bold text-foreground sm:text-3xl">{project.name}</h1>
            </div>
            <div className="mt-2.5">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-tint/10 bg-tint/5 px-2.5 py-1 text-xs font-medium", ph.cls)}>
                <PhaseIcon className="size-3.5" /> {ph.label}
              </span>
            </div>
            {project.description && <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">{project.description}</p>}
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1.5 self-start sm:self-center">
            <ProgressRing pct={pct} />
            <span className="tabular-nums text-xs text-muted-foreground">เสร็จ {counts.DONE} จาก {active} งาน</span>
          </div>
        </div>

        {(project.endDate || goLiveTarget) && (
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-tint/10 pt-4 text-xs text-muted-foreground">
            {project.endDate && <span className="inline-flex items-center gap-1.5"><CalendarClock className="size-3.5" /> เป้าหมายเสร็จ {formatThaiDate(new Date(project.endDate))}</span>}
            {isLive && goLiveActual ? (
              <span className="inline-flex items-center gap-1.5">
                <Rocket className="size-3.5 text-emerald-600 dark:text-emerald-300" /> Go-live แล้ว {formatThaiDate(new Date(goLiveActual))}
                {variance !== null && (
                  <span className={cn("rounded-full border px-1.5 py-0.5 text-[11px] font-medium", variance > 0 ? "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-200" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300")}>
                    {variance > 0 ? `ช้ากว่าเป้า ${variance} วัน` : variance === 0 ? "ตรงเป้า" : `เร็วกว่าเป้า ${Math.abs(variance)} วัน`}
                  </span>
                )}
              </span>
            ) : goLiveTarget ? (
              <span className="inline-flex items-center gap-1.5">
                <Rocket className="size-3.5 text-emerald-600 dark:text-emerald-300" /> กำหนด Go-live {formatThaiDate(new Date(goLiveTarget))}
              </span>
            ) : null}
          </div>
        )}
      </section>

      {/* System info — stack, front/back links, Go-live countdown, PIN-gated credentials */}
      {systemInfo && <ShareSystemPanel token={token} info={systemInfo} goLiveDate={isLive ? null : goLiveTarget?.toISOString() ?? null} liveAt={isLive ? goLiveActual?.toISOString() ?? null : null} />}

      {/* Plain-language headline */}
      <p className="mt-4 text-sm font-medium text-foreground">{summary}</p>

      {/* At-a-glance status counts — tap a card to filter the list */}
      <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatChip n={counts.IN_PROGRESS} label="กำลังทำ" dot="bg-sky-500" active={statusFilter === "IN_PROGRESS"} onClick={() => setStatusFilter((s) => (s === "IN_PROGRESS" ? null : "IN_PROGRESS"))} />
        <StatChip n={counts.DONE} label="เสร็จแล้ว" dot="bg-emerald-500" active={statusFilter === "DONE"} onClick={() => setStatusFilter((s) => (s === "DONE" ? null : "DONE"))} />
        <StatChip n={counts.BLOCKED} label="ติดปัญหา" dot="bg-red-500" active={statusFilter === "BLOCKED"} onClick={() => setStatusFilter((s) => (s === "BLOCKED" ? null : "BLOCKED"))} />
        <StatChip n={counts.TODO} label="รอเริ่ม" dot="bg-zinc-400" active={statusFilter === "TODO"} onClick={() => setStatusFilter((s) => (s === "TODO" ? null : "TODO"))} />
      </div>

      {canEdit && (
        <div className="mt-5">
          <GuestNameBar value={guestName} reviewers={reviewers} onChange={(v) => { setGuestName(v); try { localStorage.setItem("shareGuestName", v); } catch {} }} />
        </div>
      )}

      <div className={canEdit ? "" : "mt-6"}>
        {/* Toolbar — switch grouping & search */}
        <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {/* card / table view */}
            <div className="inline-flex w-fit rounded-lg border border-tint/10 bg-tint/[0.03] p-0.5 text-xs">
              {viewTabs.map(([k, lbl, Icon]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setView(k)}
                  className={cn("inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium transition", view === k ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  <Icon className="size-3.5" /> {lbl}
                </button>
              ))}
            </div>
            {/* group by status / board — not relevant to the timeline view */}
            <div className={cn("inline-flex w-fit rounded-lg border border-tint/10 bg-tint/[0.03] p-0.5 text-xs", diagramView && "hidden")}>
              {([["status", "ตามสถานะ"], ["board", "ตามหมวดงาน"]] as const).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setGroupBy(k)}
                  className={cn("rounded-md px-3 py-1.5 font-medium transition", groupBy === k ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหางาน…"
              className="w-full rounded-lg border border-tint/10 bg-background py-1.5 pl-8 pr-8 text-sm outline-none focus:border-tint/30"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
            )}
          </div>
        </div>

        {statusFilter && (
          <button type="button" onClick={() => setStatusFilter(null)} className="mb-3 inline-flex items-center gap-1 rounded-full border border-tint/10 bg-tint/5 px-2.5 py-1 text-xs text-muted-foreground transition hover:text-foreground">
            กรองเฉพาะ: {STATUS[statusFilter]?.label ?? statusFilter} <X className="size-3" />
          </button>
        )}

        {view === "timeline" ? (
          <ShareTimeline tasks={visible} />
        ) : view === "diagram" ? (
          <ShareStructure tasks={visible} />
        ) : view === "system" ? (
          systemInfo ? <ShareSystemDiagram info={systemInfo} /> : null
        ) : view === "devops" ? (
          systemInfo ? <ShareCicdDiagram info={systemInfo} /> : null
        ) : groups.length === 0 ? (
          <p className="rounded-xl border border-dashed border-tint/10 py-12 text-center text-sm text-muted-foreground">
            {q || statusFilter ? "ไม่พบงานที่ตรงกับเงื่อนไข" : "ยังไม่มีงานในโปรเจกต์นี้"}
          </p>
        ) : (
          <div className="space-y-5">
            {groups.map((g) => {
              const gkey = `${groupBy}:${g.key}`;
              const open = forceOpen || !collapsed.has(gkey);
              return (
                <section key={gkey}>
                  <button type="button" onClick={() => toggleGroup(gkey)} className="mb-2 flex w-full items-center gap-2 text-left">
                    <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", !open && "-rotate-90")} />
                    <span className={cn("inline-block size-2.5 rounded-full", g.dot)} />
                    <span className="text-sm font-semibold text-foreground">{g.label}</span>
                    <span className="text-xs font-normal text-muted-foreground">({g.items.length})</span>
                  </button>
                  {open && (
                    view === "table" ? (
                      <TaskTable items={g.items} token={token} canEdit={canEdit} guestName={guestName} onChanged={() => router.refresh()} />
                    ) : (
                      <div className="space-y-2.5 pl-1">
                        {g.items.map((t) => (
                          <TaskCard key={t.id} task={t} token={token} canEdit={canEdit} guestName={guestName} onChanged={() => router.refresh()} />
                        ))}
                      </div>
                    )
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <footer className="mt-10 border-t border-tint/10 pt-4 text-center text-xs text-muted-foreground">
        แชร์ผ่าน Morning · Codelabs Tech — เห็นเฉพาะข้อมูลที่ทีมเปิดให้
      </footer>
    </div>
  );
}
