"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Task, ProjectStatus } from "@prisma/client";
import { cn } from "@/lib/utils";
import { resolveAllBoards, currentColumnId, paletteOf, PALETTE } from "@/lib/projects/boards";
import { StageBoard } from "@/components/projects/stage-board";
import { BoardKanban } from "@/components/projects/board-kanban";
import { TaskListView } from "@/components/tasks/task-list-view";
import { TimelineView } from "@/components/projects/timeline-view";
import { TabVisibilitySettings } from "@/components/projects/tab-visibility-settings";
import { ProjectAccessManager } from "@/components/projects/project-access-manager";
import { ProjectTeam } from "@/components/projects/project-team";
import { AnchoredDropdown } from "@/components/common/anchored-dropdown";
import { LayoutGrid, List as ListIcon, Eye, ShieldCheck, Settings2, Plus, Trash2, GripVertical, Check, X, Search, Users } from "lucide-react";
import { toast } from "sonner";
import {
  createProjectBoard,
  updateProjectBoard,
  deleteProjectBoard,
  reorderProjectBoards,
} from "@/lib/actions/boards";
import { ProjectSummary } from "@/components/projects/project-summary";
import { ProjectFeedbackBoard } from "@/components/projects/project-feedback-board";
import { ProjectNoteTabs } from "@/components/projects/project-note-tabs";
import { ProjectChecklist } from "@/components/projects/project-checklist";
import { ProjectDeploys } from "@/components/projects/project-deploys";
import { ProjectMeetings, type Meeting } from "@/components/projects/project-meetings";
import type { ClientVaultEntry } from "@/lib/vault";
import { parseChecklist, isItemPassed } from "@/components/common/checklist-editor";
import { Progress } from "@/components/ui/progress";

type Person = { id: string; name: string | null; image: string | null; position?: string | null };
type ProjectTask = Task & {
  assignee?: Person;
  assignees?: Person[];
  _count?: { attachments: number; comments: number };
  attachments?: Array<{ id: string; isImage: boolean; filename: string }>;
};

export type Board = { id: string; key: string; label: string; color: string; order: number };

type TabKey = string; // "overview" | "summary" | ... | a board key

// Go-live badge = checklist items not yet passed. An item with reviewers passes
// only when ALL its reviewers ticked (isItemPassed), so the badge matches the list.
function checklistRemaining(value: string | null): number {
  return parseChecklist(value).filter((i) => !isItemPassed(i)).length;
}

// Deploy badge = rounds not yet fully completed (any pre/post item not passed).
function deploysRemaining(value: string | null): number {
  if (!value) return 0;
  try {
    const a = JSON.parse(value);
    if (!Array.isArray(a)) return 0;
    return a.filter((r) => {
      const items = [...parseChecklist(r?.pre), ...parseChecklist(r?.post)];
      return items.length > 0 && items.some((i) => !isItemPassed(i));
    }).length;
  } catch {
    return 0;
  }
}

function statsOf(tasks: ProjectTask[]) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "DONE").length;
  return { total, done, progress: total > 0 ? Math.round((done / total) * 100) : 0 };
}

export function ProjectBoards({
  slug,
  tasks,
  initialTab = "overview",
  noteSection,
  projectId,
  notes = null,
  feedback = null,
  feedbackLog = null,
  golive = null,
  deploys = null,
  endDate = null,
  projectStatus = "ACTIVE",
  meetings = [],
  trainings = [],
  canEditProject = false,
  members = [],
  teamMeta = null,
  currentUserId,
  canOverride = false,
  vault = { hasPin: false, entries: [] },
  boardConfig = null,
  boards = [],
  canManageBoard = false,
  tabVisibility = null,
  canSeeAllTabs = false,
  canManagePerms = false,
  memberPerms = null,
  ownerId = null,
  boardManagerIds = [],
  allUsers = [],
  customerReviewers = [],
}: {
  slug: string;
  tasks: ProjectTask[];
  initialTab?: TabKey;
  noteSection?: string;
  projectId: string;
  notes?: string | null;
  feedback?: string | null;
  feedbackLog?: string | null;
  golive?: string | null;
  deploys?: string | null;
  endDate?: string | null;
  projectStatus?: ProjectStatus;
  meetings?: Meeting[];
  trainings?: Meeting[];
  canEditProject?: boolean;
  members?: { id: string; name: string | null; image: string | null; email: string | null; position?: string | null; department?: string | null; phone?: string | null }[];
  teamMeta?: string | null;
  currentUserId?: string;
  canOverride?: boolean;
  vault?: { hasPin: boolean; entries: ClientVaultEntry[]; log?: { action: string; user: string | null; at: string; label?: string }[] };
  boardConfig?: string | null;
  boards?: Board[];
  canManageBoard?: boolean;
  tabVisibility?: string | null;
  canSeeAllTabs?: boolean;
  canManagePerms?: boolean;
  memberPerms?: string | null;
  ownerId?: string | null;
  boardManagerIds?: string[];
  allUsers?: { id: string; name: string | null; email: string; image: string | null }[];
  customerReviewers?: string[];
}) {
  // Single source of truth — Overview drag and the board tabs read/write the same list.
  const [items, setItems] = useState(tasks);
  const [boardList, setBoardList] = useState<Board[]>(boards);
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [boardView, setBoardView] = useState<"board" | "list">("board");
  const [visOpen, setVisOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);

  const visMap = useMemo<Record<string, string[]>>(() => {
    if (!tabVisibility) return {};
    try { const o = JSON.parse(tabVisibility); return o && typeof o === "object" ? o : {}; } catch { return {}; }
  }, [tabVisibility]);
  const canSeeTab = (key: string) => canSeeAllTabs || !visMap[key]?.length || (currentUserId ? visMap[key].includes(currentUserId) : false);
  const router = useRouter();

  useEffect(() => setItems(tasks), [tasks]);
  useEffect(() => setBoardList(boards), [boards]);
  useEffect(() => setTab(initialTab), [initialTab]);

  const boardKeys = useMemo(() => boardList.map((b) => b.key), [boardList]);

  // Each tab is its own URL: /projects/<slug>/<tab> (overview = the bare slug).
  const tabPath = (t: TabKey) => (t === "overview" ? `/projects/${slug}` : `/projects/${slug}/${t}`);
  const selectTab = (next: TabKey) => {
    setTab(next); // optimistic — keeps client-only filters/scroll snappy
    router.push(tabPath(next), { scroll: false });
  };

  const moveBoard = (id: string, board: string | null) =>
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, board } : t)));

  const moveStage = (id: string, stage: string) =>
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, stage } : t)));

  // Search/filter — text matches code, title, or any assignee name. Applied to
  // every view (boards, overview, summary, timeline). Drag still uses the full
  // `items` list so moving a card while filtering works.
  const [q, setQ] = useState("");
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterBtnRef = useRef<HTMLButtonElement>(null);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle && assigneeIds.length === 0) return items;
    return items.filter((t) => {
      if (assigneeIds.length > 0) {
        const ids = [t.assignee?.id, ...(t.assignees ?? []).map((a) => a.id)].filter(Boolean) as string[];
        if (!ids.some((id) => assigneeIds.includes(id))) return false;
      }
      if (needle) {
        const hay = `${t.title} ${t.code ?? `#${t.number}`} ${t.assignee?.name ?? ""} ${(t.assignees ?? []).map((a) => a.name ?? "").join(" ")}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [items, q, assigneeIds]);
  const filterActive = q.trim().length > 0 || assigneeIds.length > 0;

  const byBoard = useMemo(() => {
    const map = new Map<string, ProjectTask[]>();
    for (const b of boardList) map.set(b.key, []);
    for (const t of shown) if (t.board) map.get(t.board)?.push(t);
    return map;
  }, [shown, boardList]);

  // All boards' columns (for cross-board mirror linking).
  const allCols = useMemo(() => resolveAllBoards(boardConfig, boardKeys), [boardConfig, boardKeys]);

  // Cards mirrored into a board from other boards via linked columns.
  const mirrorsForBoard = (target: string): Record<string, ProjectTask[]> => {
    const map: Record<string, ProjectTask[]> = {};
    const targetCols = allCols[target] ?? [];
    for (const t of shown) {
      if (!t.board || t.board === target) continue;
      const fromCols = allCols[t.board];
      if (!fromCols) continue;
      const fromColId = currentColumnId(t.stage, fromCols);
      const fromCol = fromCols.find((c) => c.id === fromColId);
      for (const colB of targetCols) {
        const linked =
          fromCol?.links?.some((l) => l.board === target && l.colId === colB.id) ||
          colB.links?.some((l) => l.board === t.board && l.colId === fromColId);
        if (linked) (map[colB.id] ??= []).push(t);
      }
    }
    return map;
  };

  // Deploy rounds (with a date) shown on the project calendar.
  const deployEvents = useMemo(() => {
    if (!deploys) return [] as { id: string; title: string; kind: "deploy"; startAt: string; link: string | null }[];
    try {
      const a = JSON.parse(deploys);
      if (!Array.isArray(a)) return [];
      return a
        .filter((r: { date?: unknown }) => r && typeof r.date === "string" && r.date)
        .map((r: { id: string; title?: string; date: string }) => ({ id: r.id, title: r.title ?? "Deploy", kind: "deploy" as const, startAt: r.date, link: null }));
    } catch {
      return [];
    }
  }, [deploys]);

  const tabs: { key: TabKey; label: string; count?: number; dot?: string }[] = [
    { key: "overview", label: "Overview", count: shown.length },
    { key: "summary", label: "Summary" },
    { key: "timeline", label: "Timeline" },
    { key: "team", label: "Team", count: members.length },
    { key: "note", label: "Note" },
    { key: "meeting", label: "Meeting", count: meetings.length },
    { key: "training", label: "Training", count: trainings.length },
    { key: "feedback", label: "Feedback" },
    { key: "golive", label: "Go-live", count: checklistRemaining(golive) || undefined },
    ...boardList.map((b) => ({ key: b.key, label: b.label, count: byBoard.get(b.key)?.length ?? 0, dot: paletteOf(b.color).dot })),
    { key: "deploy", label: "Deploy", count: deploysRemaining(deploys) || undefined }, // Deploy ไว้ท้ายสุดของกลุ่ม Board
  ];
  const visibleTabs = tabs.filter((t) => canSeeTab(t.key));

  // The execution/board tabs are grouped under a single top-level "Board" heading
  // (like Note → its sub-tabs), instead of sitting flat next to Overview/Note/etc.
  const boardGroupKeys = useMemo<Set<TabKey>>(
    () => new Set<TabKey>(["overview", "golive", "deploy", ...boardKeys]),
    [boardKeys],
  );
  const isBoardTab = (k: TabKey) => boardGroupKeys.has(k);
  const topVisible = visibleTabs.filter((t) => !isBoardTab(t.key));
  const boardVisible = visibleTabs.filter((t) => isBoardTab(t.key));
  const boardActive = isBoardTab(tab);

  // If the active tab becomes hidden/removed, fall back to the first visible one
  // (and keep the URL in sync so a deep-link to a now-hidden tab self-corrects).
  useEffect(() => {
    if (!visibleTabs.some((t) => t.key === tab)) {
      const fb = (visibleTabs[0]?.key ?? "overview") as TabKey;
      setTab(fb);
      router.replace(tabPath(fb), { scroll: false });
    }
  }, [tabVisibility, boardList]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 border-b border-tint/10 pb-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="scrollbar-idle-hide -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 [&>*]:shrink-0 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {topVisible.map((t) => (
            <TabButton key={t.key} active={tab === t.key} label={t.label} count={t.count} onClick={() => selectTab(t.key)} />
          ))}
          {boardVisible.length > 0 && (
            <TabButton
              active={boardActive}
              label="Board"
              onClick={() => selectTab(boardActive ? tab : boardVisible[0].key)}
            />
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
        <div className="relative flex-1 sm:flex-none">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหางาน / code / คน…"
            className="h-8 w-full rounded-lg border border-tint/10 bg-tint/5 pl-7 pr-6 text-xs text-foreground outline-none transition focus:border-tint/30 sm:w-48"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="ล้างค้นหา"><X className="size-3.5" /></button>
          )}
        </div>
        <div className="relative">
          <button
            ref={filterBtnRef}
            type="button"
            onClick={() => setFilterOpen((o) => !o)}
            className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition", assigneeIds.length ? "border-sky-400/40 bg-sky-500/10 text-sky-700 dark:text-sky-200" : "border-tint/10 bg-tint/5 text-muted-foreground hover:bg-tint/10")}
          >
            <Users className="size-3.5" /> คน{assigneeIds.length ? ` (${assigneeIds.length})` : ""}
          </button>
          <AnchoredDropdown anchorRef={filterBtnRef} open={filterOpen} onClose={() => setFilterOpen(false)} align="right" className="p-1.5">
            <div className="flex items-center justify-between px-1.5 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">
              <span>กรองตามผู้รับผิดชอบ</span>
              {members.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAssigneeIds(assigneeIds.length === members.length ? [] : members.map((m) => m.id))}
                  className="text-sky-600 dark:text-sky-300 hover:underline"
                >
                  {assigneeIds.length === members.length ? "ล้างทั้งหมด" : "เลือกทั้งหมด"}
                </button>
              )}
            </div>
            {members.length === 0 && <p className="px-2 py-2 text-center text-[11px] text-muted-foreground">ไม่มีสมาชิก</p>}
            {members.map((m) => {
              const on = assigneeIds.includes(m.id);
              return (
                <button key={m.id} type="button" onClick={() => setAssigneeIds((ids) => (on ? ids.filter((x) => x !== m.id) : [...ids, m.id]))} className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition", on ? "bg-sky-500/15 text-sky-700 dark:text-sky-100" : "text-foreground hover:bg-tint/10")}>
                  <span className={cn("flex size-4 shrink-0 items-center justify-center rounded border", on ? "border-sky-400 bg-sky-500/30 text-sky-700 dark:text-sky-100" : "border-tint/20")}>{on && <Check className="size-3" />}</span>
                  {m.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.image} alt="" className="size-6 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-tint/10 text-[10px] font-medium text-muted-foreground">{(m.name ?? m.email ?? "?").charAt(0).toUpperCase()}</span>
                  )}
                  <span className="truncate">{m.name ?? m.email ?? "—"}</span>
                </button>
              );
            })}
          </AnchoredDropdown>
        </div>
        {canManagePerms && (
          <button type="button" onClick={() => setVisOpen(true)} title="ตั้งค่าการมองเห็นแท็บของโปรเจกต์นี้" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-tint/10 bg-tint/5 px-2.5 text-xs text-muted-foreground transition hover:bg-tint/10">
            <Eye className="size-4" /> <span className="hidden sm:inline">การมองเห็น</span>
          </button>
        )}
        {canManagePerms && (
          <button type="button" onClick={() => setAccessOpen(true)} title="ตั้งค่าสิทธิ์รายคน (เพิ่ม/ลบ/แก้ไข)" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-tint/10 bg-tint/5 px-2.5 text-xs text-muted-foreground transition hover:bg-tint/10">
            <ShieldCheck className="size-4" /> <span className="hidden sm:inline">สิทธิ์</span>
          </button>
        )}
        </div>
      </div>

      {filterActive && (
        <p className="-mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          กรองอยู่ — เจอ {shown.length} งาน
          {q.trim() && <span className="rounded-full bg-tint/10 px-1.5 text-muted-foreground">“{q.trim()}”</span>}
          {assigneeIds.length > 0 && <span className="rounded-full bg-sky-500/15 px-1.5 text-sky-700 dark:text-sky-200">{assigneeIds.length} คน</span>}
          <button type="button" onClick={() => { setQ(""); setAssigneeIds([]); }} className="text-sky-600 dark:text-sky-300 hover:underline">ล้างทั้งหมด</button>
        </p>
      )}

      {boardActive && boardVisible.length > 0 && (
        <div className="space-y-2 border-b border-tint/10 pb-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {boardVisible.map((t) => (
              <TabButton key={t.key} active={tab === t.key} label={t.label} count={t.count} dot={t.dot} onClick={() => selectTab(t.key)} />
            ))}
            {canManageBoard && (
              <button
                type="button"
                onClick={() => setManageOpen((o) => !o)}
                title="จัดการบอร์ด (เพิ่ม / แก้ไข / ลบ / จัดลำดับ)"
                className={cn(
                  "ml-1 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition",
                  manageOpen ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200" : "border-tint/10 bg-tint/5 text-muted-foreground hover:bg-tint/10",
                )}
              >
                <Settings2 className="size-4" /> จัดการบอร์ด
              </button>
            )}
          </div>
          {manageOpen && canManageBoard && (
            <BoardManager
              projectId={projectId}
              boards={boardList}
              onChange={setBoardList}
              onAfter={() => router.refresh()}
            />
          )}
        </div>
      )}

      {visOpen && (
        <TabVisibilitySettings
          projectId={projectId}
          tabs={tabs.map((t) => ({ key: t.key, label: t.label }))}
          members={members}
          initial={visMap}
          onClose={() => setVisOpen(false)}
        />
      )}

      {accessOpen && (
        <ProjectAccessManager
          projectId={projectId}
          members={members}
          ownerId={ownerId}
          ownerName={members.find((m) => m.id === ownerId)?.name ?? null}
          boardManagerIds={boardManagerIds}
          memberPerms={memberPerms}
          onClose={() => setAccessOpen(false)}
        />
      )}

      {tab === "overview" ? (
        <div className="space-y-5">
          <SummaryTiles tasks={shown} />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {boardList.map((b) => {
              const s = statsOf(byBoard.get(b.key) ?? []);
              return (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => selectTab(b.key)}
                  className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3 text-left transition hover:border-tint/20"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className={cn("size-2 rounded-full", paletteOf(b.color).dot)} />
                      {b.label}
                    </span>
                    <span className="text-xs text-muted-foreground">{s.done}/{s.total}</span>
                  </div>
                  <Progress value={s.progress} className="mt-2 h-1.5" />
                </button>
              );
            })}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-muted-foreground">
                {boardView === "board" ? "จัดงานเข้าบอร์ด — ลากการ์ดข้ามคอลัมน์เพื่อย้ายบอร์ด" : "รายการงานทั้งหมด"}
              </h3>
              <ViewToggle view={boardView} onChange={setBoardView} />
            </div>
            {boardView === "board" ? <BoardKanban tasks={shown} boards={boardList} onMove={moveBoard} /> : <TaskListView tasks={shown} boards={boardList} />}
          </div>
        </div>
      ) : tab === "summary" ? (
        <ProjectSummary
          slug={slug}
          tasks={shown}
          boards={boardList}
          golive={golive}
          deploys={deploys}
          endDate={endDate}
          status={projectStatus}
          events={[
            ...meetings.map((m) => ({ id: m.id, title: m.title, kind: "meeting" as const, startAt: m.startAt, link: m.link })),
            ...trainings.map((m) => ({ id: m.id, title: m.title, kind: "training" as const, startAt: m.startAt, link: m.link })),
            ...deployEvents,
          ]}
        />
      ) : tab === "timeline" ? (
        <TimelineView tasks={shown} boards={boardList} />
      ) : tab === "team" ? (
        <ProjectTeam projectId={projectId} members={members} ownerId={ownerId} teamMeta={teamMeta} canManage={canManagePerms} allUsers={allUsers} />
      ) : tab === "note" ? (
        <ProjectNoteTabs key={noteSection ?? "general"} projectId={projectId} slug={slug} activeSection={noteSection} value={notes} canEdit={canEditProject} vault={vault} customerReviewers={customerReviewers} />
      ) : tab === "meeting" ? (
        <ProjectMeetings projectId={projectId} slug={slug} meetings={meetings} canEdit={canEditProject} members={members} />
      ) : tab === "training" ? (
        <ProjectMeetings projectId={projectId} slug={slug} meetings={trainings} canEdit={canEditProject} kind="training" members={members} />
      ) : tab === "feedback" ? (
        <ProjectFeedbackBoard
          projectId={projectId}
          slug={slug}
          feedback={feedback}
          feedbackLog={feedbackLog}
          canEdit={canEditProject}
          tasks={tasks.map((t) => ({ id: t.id, code: t.code ?? null, number: t.number, title: t.title, status: t.status }))}
        />
      ) :tab === "golive" ? (
        <ProjectChecklist projectId={projectId} field="golive" value={golive} canEdit={canEditProject} members={members} currentUserId={currentUserId} canOverride={canOverride} />
      ) : tab === "deploy" ? (
        <ProjectDeploys projectId={projectId} value={deploys} canEdit={canEditProject} members={members} currentUserId={currentUserId} canOverride={canOverride} />
      ) : (
        <div className="space-y-4">
          <SummaryTiles tasks={byBoard.get(tab) ?? []} />
          <div className="flex justify-end">
            <ViewToggle view={boardView} onChange={setBoardView} />
          </div>
          {boardView === "board" ? (
            <StageBoard key={tab} board={tab} boards={boardList} tasks={byBoard.get(tab) ?? []} columns={allCols[tab]} projectId={projectId} canManageBoard={canManageBoard} onMove={moveStage} mirrors={mirrorsForBoard(tab)} allColumns={allCols} />
          ) : (
            <TaskListView tasks={byBoard.get(tab) ?? []} board={tab} columns={allCols[tab]} boards={boardList} />
          )}
        </div>
      )}
    </div>
  );
}

// Inline editor for a project's boards: add, rename, recolor, delete, drag to reorder.
function BoardManager({
  projectId,
  boards,
  onChange,
  onAfter,
}: {
  projectId: string;
  boards: Board[];
  onChange: (next: Board[]) => void;
  onAfter: () => void;
}) {
  const [pending, start] = useTransition();
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [colorFor, setColorFor] = useState<string | null>(null);

  const run = (fn: () => Promise<unknown>, ok?: string) =>
    start(async () => {
      try {
        await fn();
        if (ok) toast.success(ok);
        onAfter();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
        onAfter(); // resync from server on failure
      }
    });

  const addBoard = () => {
    const label = newLabel.trim();
    if (!label) return;
    setNewLabel("");
    run(async () => {
      const b = (await createProjectBoard(projectId, label)) as Board;
      onChange([...boards, b]);
    }, "เพิ่มบอร์ดแล้ว");
  };

  const rename = (id: string, label: string) => {
    const b = boards.find((x) => x.id === id);
    if (!b || b.label === label.trim() || !label.trim()) return;
    const next = label.trim();
    onChange(boards.map((x) => (x.id === id ? { ...x, label: next } : x)));
    run(() => updateProjectBoard(id, { label: next }));
  };

  const recolor = (id: string, color: string) => {
    setColorFor(null);
    onChange(boards.map((x) => (x.id === id ? { ...x, color } : x)));
    run(() => updateProjectBoard(id, { color }));
  };

  const remove = (b: Board) => {
    if (!confirm(`ลบบอร์ด "${b.label}"? งานที่อยู่ในบอร์ดนี้จะถูกนำออกจากบอร์ด (ไม่ถูกลบ)`)) return;
    onChange(boards.filter((x) => x.id !== b.id));
    run(() => deleteProjectBoard(b.id), "ลบบอร์ดแล้ว");
  };

  const onDrop = (targetKey: string) => {
    setOverKey(null);
    const from = dragKey;
    setDragKey(null);
    if (!from || from === targetKey) return;
    const ids = boards.map((b) => b.key);
    const fromIdx = ids.indexOf(from);
    const toIdx = ids.indexOf(targetKey);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...boards];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    const reordered = next.map((b, i) => ({ ...b, order: i }));
    onChange(reordered);
    run(() => reorderProjectBoards(projectId, reordered.map((b) => b.id)));
  };

  return (
    <div className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
      <div className="mb-2 text-xs font-semibold text-muted-foreground">จัดการบอร์ด — ลากเพื่อจัดลำดับ</div>
      <div className="space-y-1.5">
        {boards.map((b) => {
          const pal = paletteOf(b.color);
          return (
            <div
              key={b.id}
              draggable
              onDragStart={() => setDragKey(b.key)}
              onDragOver={(e) => { e.preventDefault(); setOverKey(b.key); }}
              onDragLeave={() => setOverKey((k) => (k === b.key ? null : k))}
              onDrop={() => onDrop(b.key)}
              className={cn(
                "flex items-center gap-2 rounded-md border border-tint/10 bg-card/50 p-1.5",
                overKey === b.key && "border-emerald-400/40",
                dragKey === b.key && "opacity-50",
              )}
            >
              <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground" />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setColorFor((c) => (c === b.id ? null : b.id))}
                  className={cn("size-4 shrink-0 rounded-full ring-1 ring-tint/20", pal.dot)}
                  title="เปลี่ยนสี"
                />
                {colorFor === b.id && (
                  <div className="absolute z-10 mt-1 flex w-44 flex-wrap gap-1 rounded-lg border border-tint/10 bg-card p-2 shadow-xl">
                    {PALETTE.map((p) => (
                      <button key={p.key} type="button" title={p.label} onClick={() => recolor(b.id, p.key)} className={cn("size-5 rounded-full ring-1 ring-tint/20", p.dot, b.color === p.key && "ring-2 ring-white")} />
                    ))}
                  </div>
                )}
              </div>
              <input
                defaultValue={b.label}
                onBlur={(e) => rename(b.id, e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                className="h-7 flex-1 rounded-md border border-tint/10 bg-transparent px-2 text-sm text-foreground outline-none focus:border-tint/30"
              />
              <button type="button" onClick={() => remove(b)} disabled={pending} className="shrink-0 rounded-md p-1.5 text-muted-foreground transition hover:bg-red-500/10 hover:text-red-600 dark:text-red-300" title="ลบบอร์ด">
                <Trash2 className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") addBoard(); }}
          placeholder="ชื่อบอร์ดใหม่"
          className="h-8 flex-1 rounded-md border border-tint/10 bg-transparent px-2.5 text-sm text-foreground outline-none focus:border-tint/30"
        />
        <button type="button" onClick={addBoard} disabled={pending || !newLabel.trim()} className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-700 dark:text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-40">
          <Plus className="size-4" /> เพิ่มบอร์ด
        </button>
      </div>
    </div>
  );
}

function TabButton({
  active,
  label,
  count,
  dot,
  onClick,
}: {
  active: boolean;
  label: string;
  count?: number;
  dot?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors",
        active ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground",
      )}
    >
      {dot && <span className={cn("size-2 rounded-full", dot)} />}
      {label}
      {count != null && (
        <span className="rounded-full bg-tint/10 px-1.5 text-[10px] tabular-nums text-muted-foreground">{count}</span>
      )}
    </button>
  );
}

function ViewToggle({ view, onChange }: { view: "board" | "list"; onChange: (v: "board" | "list") => void }) {
  return (
    <div className="flex rounded-lg border border-tint/10 bg-tint/5 p-0.5">
      <button type="button" onClick={() => onChange("board")} className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition", view === "board" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>
        <LayoutGrid className="size-3.5" /> บอร์ด
      </button>
      <button type="button" onClick={() => onChange("list")} className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition", view === "list" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>
        <ListIcon className="size-3.5" /> รายการ
      </button>
    </div>
  );
}

function SummaryTiles({ tasks }: { tasks: ProjectTask[] }) {
  const now = new Date();
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "DONE").length;
  const inProgress = tasks.filter((t) => t.status === "IN_PROGRESS").length;
  const todo = tasks.filter((t) => t.status === "TODO").length;
  const overdue = tasks.filter(
    (t) => t.status !== "DONE" && t.status !== "CANCELLED" && t.dueDate && new Date(t.dueDate) < now,
  ).length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
      <Tile label="ทั้งหมด" value={total} />
      <Tile label="รอทำ" value={todo} tone="text-muted-foreground" />
      <Tile label="กำลังทำ" value={inProgress} tone="text-amber-600 dark:text-amber-300" />
      <Tile label="เสร็จ" value={done} tone="text-emerald-600 dark:text-emerald-300" />
      <Tile label="เกินกำหนด" value={overdue} tone="text-red-600 dark:text-red-300" />
      <Tile label="ความคืบหน้า" value={`${progress}%`} />
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className={cn("mt-0.5 text-xl font-semibold tabular-nums", tone)}>{value}</div>
    </div>
  );
}
