"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import type { Task, TaskStatus, TaskPriority } from "@prisma/client";
import { TaskCard, EmptyTasks } from "@/components/task-card";
import { KanbanBoard } from "@/components/kanban-board";
import { PriorityIcon } from "@/components/priority-icon";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, LayoutGrid, List as ListIcon, KanbanSquare, ListTodo, Zap, AlertCircle, CheckCircle2, Clock, X } from "lucide-react";
import { cn, formatThaiDateShort } from "@/lib/utils";
import { taskHref } from "@/lib/task-href";

type TaskData = Task & { _count?: { attachments: number; comments: number }; attachments?: { id: string; isImage: boolean; filename: string }[]; project?: { slug: string } | null };
type ProjectLite = { id: string; name: string; color: string | null; slug: string };

const STATUS_META: Record<TaskStatus, { label: string; cls: string; dot: string }> = {
  TODO: { label: "รอทำ", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", dot: "bg-sky-400" },
  IN_PROGRESS: { label: "กำลังทำ", cls: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300", dot: "bg-amber-400" },
  BLOCKED: { label: "ติดขัด", cls: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300", dot: "bg-red-400" },
  DONE: { label: "เสร็จ", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400" },
  CANCELLED: { label: "ยกเลิก", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", dot: "bg-zinc-600" },
};
const PRIORITY_TH: Record<TaskPriority, string> = { URGENT: "เร่งด่วน", HIGH: "สูง", MEDIUM: "ปานกลาง", LOW: "ต่ำ" };
const STATUS_CHIPS: { key: string; label: string }[] = [
  { key: "all", label: "ทั้งหมด" }, { key: "TODO", label: "รอทำ" }, { key: "IN_PROGRESS", label: "กำลังทำ" }, { key: "BLOCKED", label: "ติดขัด" }, { key: "DONE", label: "เสร็จ" },
];

export function TasksView({ tasks, projects, viewerId, canManage = false }: { tasks: TaskData[]; projects: ProjectLite[]; viewerId?: string; canManage?: boolean }) {
  const [view, setView] = useState<"list" | "table" | "kanban">("list");
  const [statusF, setStatusF] = useState("all");
  const [projectF, setProjectF] = useState("all");
  const [priorityF, setPriorityF] = useState("all");
  const [q, setQ] = useState("");

  useEffect(() => { const v = localStorage.getItem("tasks-view"); if (v === "list" || v === "table" || v === "kanban") setView(v); }, []);
  const changeView = (v: "list" | "table" | "kanban") => { setView(v); try { localStorage.setItem("tasks-view", v); } catch {} };

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const now = Date.now();
  const isOverdue = (t: TaskData) => !!t.dueDate && new Date(t.dueDate).getTime() < now && t.status !== "DONE" && t.status !== "CANCELLED";

  const stats = useMemo(() => ({
    all: tasks.length,
    todo: tasks.filter((t) => t.status === "TODO").length,
    inProgress: tasks.filter((t) => t.status === "IN_PROGRESS").length,
    overdue: tasks.filter(isOverdue).length,
    done: tasks.filter((t) => t.status === "DONE").length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [tasks]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return tasks.filter((t) =>
      (statusF === "all" || t.status === statusF) &&
      (projectF === "all" || (projectF === "none" ? !t.projectId : t.projectId === projectF)) &&
      (priorityF === "all" || t.priority === priorityF) &&
      (!needle || (t.title?.toLowerCase().includes(needle) || (t.code ?? `#${t.number}`).toLowerCase().includes(needle))),
    );
  }, [tasks, statusF, projectF, priorityF, q]);

  const hasFilter = statusF !== "all" || projectF !== "all" || priorityF !== "all" || q.trim() !== "";

  return (
    <div className="space-y-4">
      {/* stat tiles */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <StatTile icon={ListTodo} label="ทั้งหมด" value={stats.all} tone="text-foreground" active={statusF === "all"} onClick={() => setStatusF("all")} />
        <StatTile icon={Clock} label="รอทำ" value={stats.todo} tone="text-sky-600 dark:text-sky-300" active={statusF === "TODO"} onClick={() => setStatusF("TODO")} />
        <StatTile icon={Zap} label="กำลังทำ" value={stats.inProgress} tone="text-amber-600 dark:text-amber-300" active={statusF === "IN_PROGRESS"} onClick={() => setStatusF("IN_PROGRESS")} />
        <StatTile icon={AlertCircle} label="เกินกำหนด" value={stats.overdue} tone={stats.overdue > 0 ? "text-red-600 dark:text-red-300" : "text-muted-foreground"} />
        <StatTile icon={CheckCircle2} label="เสร็จ" value={stats.done} tone="text-emerald-600 dark:text-emerald-300" active={statusF === "DONE"} onClick={() => setStatusF("DONE")} />
      </div>

      {/* toolbar: search + filters + view toggle */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-tint/10 bg-tint/[0.02] p-2.5">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่องาน / รหัส" className="h-9 pl-8" />
        </div>
        <Select value={projectF} onValueChange={setProjectF}>
          <SelectTrigger size="sm" className="h-9 w-auto bg-tint/[0.04] text-xs"><SelectValue placeholder="ทุกโปรเจกต์" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกโปรเจกต์</SelectItem>
            <SelectItem value="none">ไม่มีโปรเจกต์</SelectItem>
            {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={priorityF} onValueChange={setPriorityF}>
          <SelectTrigger size="sm" className="h-9 w-auto bg-tint/[0.04] text-xs"><SelectValue placeholder="ทุกความสำคัญ" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกความสำคัญ</SelectItem>
            {(["URGENT", "HIGH", "MEDIUM", "LOW"] as TaskPriority[]).map((p) => <SelectItem key={p} value={p}>{PRIORITY_TH[p]}</SelectItem>)}
          </SelectContent>
        </Select>
        {hasFilter && <button type="button" onClick={() => { setStatusF("all"); setProjectF("all"); setPriorityF("all"); setQ(""); }} className="inline-flex items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground hover:text-foreground"><X className="size-3.5" /> ล้าง</button>}
        <span className="text-xs text-muted-foreground">{filtered.length} รายการ</span>
        <div className="ml-auto inline-flex rounded-md border border-tint/10 bg-tint/[0.02] p-0.5">
          <ViewBtn active={view === "list"} onClick={() => changeView("list")} icon={ListIcon} title="รายการ" />
          <ViewBtn active={view === "table"} onClick={() => changeView("table")} icon={LayoutGrid} title="ตาราง" />
          <ViewBtn active={view === "kanban"} onClick={() => changeView("kanban")} icon={KanbanSquare} title="Kanban" />
        </div>
      </div>

      {/* views */}
      {view === "kanban" ? (
        <KanbanBoard tasks={filtered.filter((t) => t.status !== "CANCELLED")} />
      ) : filtered.length === 0 ? (
        <EmptyTasks label={hasFilter ? "ไม่พบงานตามเงื่อนไข" : "ยังไม่มีงาน"} />
      ) : view === "table" ? (
        <TaskTable tasks={filtered} projectMap={projectMap} isOverdue={isOverdue} />
      ) : (
        <div className="space-y-2">{filtered.map((t) => <TaskCard key={t.id} task={t} canEdit={canManage || t.assigneeId === viewerId} canDelete={canManage} />)}</div>
      )}
    </div>
  );
}

function StatTile({ icon: Icon, label, value, tone, active, onClick }: { icon: React.ElementType; label: string; value: number; tone: string; active?: boolean; onClick?: () => void }) {
  const Cmp = onClick ? "button" : "div";
  return (
    <Cmp type={onClick ? "button" : undefined} onClick={onClick} className={cn("rounded-xl border bg-tint/[0.02] p-3 text-left transition", onClick && "hover:border-tint/25", active ? "border-tint/30 bg-tint/[0.05]" : "border-tint/10")}>
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground"><Icon className={cn("size-3.5", tone)} /> {label}</div>
      <div className={cn("mt-1 text-2xl font-semibold tabular-nums", tone)}>{value}</div>
    </Cmp>
  );
}

function ViewBtn({ active, onClick, icon: Icon, title }: { active: boolean; onClick: () => void; icon: React.ElementType; title: string }) {
  return <button type="button" onClick={onClick} title={title} className={cn("rounded p-1.5 transition", active ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground")}><Icon className="size-4" /></button>;
}

const COLS = "sm:grid-cols-[1fr_120px_140px_120px_110px]";
function TaskTable({ tasks, projectMap, isOverdue }: { tasks: TaskData[]; projectMap: Map<string, ProjectLite>; isOverdue: (t: TaskData) => boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-tint/10">
      <div className={cn("hidden gap-3 border-b border-tint/10 bg-tint/[0.03] px-3 py-2 text-[11px] font-medium text-muted-foreground sm:grid", COLS)}>
        <div>งาน</div><div>ความสำคัญ</div><div>โปรเจกต์</div><div>กำหนดส่ง</div><div>สถานะ</div>
      </div>
      <div className="divide-y divide-tint/5">
        {tasks.map((t) => {
          const proj = t.projectId ? projectMap.get(t.projectId) : null;
          const overdue = isOverdue(t);
          const meta = STATUS_META[t.status];
          return (
            <div key={t.id} className={cn("grid grid-cols-1 gap-1.5 px-3 py-2.5 transition-colors hover:bg-tint/[0.02] sm:items-center sm:gap-3", COLS)}>
              <Link href={taskHref(t.id, proj?.slug)} className="flex min-w-0 items-center gap-2">
                <span className={cn("size-2 shrink-0 rounded-full", meta.dot)} />
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
                <span className={cn("truncate text-sm text-foreground hover:underline", t.status === "DONE" && "text-muted-foreground line-through")} title={t.title}>{t.title}</span>
              </Link>
              <div className="flex items-center gap-1.5 pl-4 text-xs text-muted-foreground sm:pl-0"><PriorityIcon priority={t.priority} /> {PRIORITY_TH[t.priority]}</div>
              <div className="truncate pl-4 text-xs text-muted-foreground sm:pl-0">{proj ? <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: proj.color ?? "#a1a1aa" }} /> {proj.name}</span> : <span className="text-muted-foreground">—</span>}</div>
              <div className="pl-4 text-xs sm:pl-0">{t.dueDate ? <span className={overdue ? "text-red-600 dark:text-red-300" : "text-muted-foreground"}>{formatThaiDateShort(new Date(t.dueDate))}</span> : <span className="text-muted-foreground">—</span>}</div>
              <div className="pl-4 sm:pl-0"><Badge variant="outline" className={cn("text-[10px]", meta.cls)}>{meta.label}</Badge></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
