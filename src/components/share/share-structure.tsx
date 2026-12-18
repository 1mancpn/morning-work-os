"use client";

import { CheckCircle2 } from "lucide-react";
import { cn, formatThaiDateShort } from "@/lib/utils";
import { STATUS } from "@/components/share/share-bits";
import type { ShareTask } from "@/components/share/share-types";

// "โครงสร้าง" view — a phase → sub-task tree diagram for the customer.
// The board is stored flat (parentId is null so subtasks survive the share query),
// so the hierarchy is derived from the title convention instead:
//   "Phase N — <name>"  → a phase node
//   "N.M <name>"        → a sub-task of phase N
// Anything else is listed as a loose task under "อื่นๆ".

const HEADER_RE = /^Phase\s+(\d+)\s*[—–\-:]\s*(.*)$/i;
const SUB_RE = /^(\d+)\.(\d+)\s*(.*)$/;

// Dot colour per status — matches STATUS_GROUPS on the board.
const DOT: Record<string, string> = {
  TODO: "bg-zinc-400",
  IN_PROGRESS: "bg-sky-500",
  BLOCKED: "bg-red-500",
  DONE: "bg-emerald-500",
  CANCELLED: "bg-zinc-500",
};

type PhaseNode = { no: number; header: ShareTask | null; name: string; children: ShareTask[] };

function subOf(t: ShareTask): { minor: number; name: string } | null {
  const m = t.title.match(SUB_RE);
  return m ? { minor: parseInt(m[2], 10), name: m[3].trim() || t.title } : null;
}

function buildPhases(tasks: ShareTask[]): { phases: PhaseNode[]; loose: ShareTask[] } {
  const map = new Map<number, PhaseNode>();
  const ensure = (no: number) => {
    let n = map.get(no);
    if (!n) { n = { no, header: null, name: `Phase ${no}`, children: [] }; map.set(no, n); }
    return n;
  };
  const loose: ShareTask[] = [];
  for (const t of tasks) {
    const h = t.title.match(HEADER_RE);
    if (h) { const n = ensure(parseInt(h[1], 10)); n.header = t; if (h[2].trim()) n.name = h[2].trim(); continue; }
    const s = t.title.match(SUB_RE);
    if (s) { ensure(parseInt(s[1], 10)).children.push(t); continue; }
    loose.push(t);
  }
  return { phases: Array.from(map.values()).sort((a, b) => a.no - b.no), loose };
}

function Chip({ status }: { status: string }) {
  const st = STATUS[status] ?? STATUS.TODO;
  return <span className={cn("inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", st.cls)}>{st.label}</span>;
}

function Due({ task }: { task: ShareTask }) {
  if (!task.dueDate) return null;
  return <span className="whitespace-nowrap tabular-nums text-[11px] text-muted-foreground">{formatThaiDateShort(new Date(task.dueDate))}</span>;
}

function TaskRow({ task, label }: { task: ShareTask; label?: string }) {
  return (
    <li className="flex items-start gap-2 py-1.5">
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", DOT[task.status] ?? DOT.TODO)} />
      {label && <span className="mt-px shrink-0 font-mono text-xs text-muted-foreground">{label}</span>}
      <span className="min-w-0 flex-1 text-sm text-foreground">{label ? (subOf(task)?.name ?? task.title) : task.title}</span>
      <div className="flex shrink-0 items-center gap-2">
        <Due task={task} />
        <Chip status={task.status} />
      </div>
    </li>
  );
}

export function ShareStructure({ tasks }: { tasks: ShareTask[] }) {
  const { phases, loose } = buildPhases(tasks);

  if (phases.length === 0 && loose.length === 0) {
    return <p className="rounded-xl border border-dashed border-tint/10 py-12 text-center text-sm text-muted-foreground">ยังไม่มีงานในโปรเจกต์นี้</p>;
  }

  return (
    <div>
      <ol className="relative">
        {phases.map((p, i) => {
          const leaf = p.children.length === 0; // e.g. Phase 1 is its own single deliverable
          const total = leaf ? 1 : p.children.length;
          const done = leaf ? (p.header?.status === "DONE" ? 1 : 0) : p.children.filter((c) => c.status === "DONE").length;
          const allDone = done === total && total > 0;
          const anyActive = (leaf ? [p.header] : p.children).some((c) => c?.status === "IN_PROGRESS");
          const nodeCls = allDone ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
            : anyActive ? "border-sky-500/50 bg-sky-500/10 text-sky-600 dark:text-sky-300"
              : "border-tint/20 bg-tint/[0.04] text-muted-foreground";
          return (
            <li key={p.no} className="relative pl-11">
              {/* spine connector to the next phase */}
              {i < phases.length - 1 && <span className="absolute bottom-[-14px] left-[15px] top-9 w-px bg-tint/15" />}
              {/* node: phase number (or a check when the whole phase is done) */}
              <span className={cn("absolute left-0 top-0.5 grid size-8 shrink-0 place-items-center rounded-full border text-sm font-bold", nodeCls)}>
                {allDone ? <CheckCircle2 className="size-4" /> : p.no}
              </span>

              <div className="mb-4 rounded-2xl border border-tint/10 bg-tint/[0.02] p-4">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Phase {p.no}</span>
                  <h3 className="text-sm font-bold text-foreground">{p.name}</h3>
                  {!leaf && (
                    <span className="ml-auto tabular-nums text-[11px] text-muted-foreground">เสร็จ {done}/{total}</span>
                  )}
                  {leaf && p.header && (
                    <div className="ml-auto flex items-center gap-2"><Due task={p.header} /><Chip status={p.header.status} /></div>
                  )}
                </div>

                {!leaf && (
                  <ul className="mt-2 divide-y divide-tint/[0.06] border-t border-tint/[0.06] pt-1">
                    {p.children.map((c) => {
                      const s = subOf(c);
                      return <TaskRow key={c.id} task={c} label={s ? `${p.no}.${s.minor}` : undefined} />;
                    })}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {loose.length > 0 && (
        <div className="mt-2 rounded-2xl border border-tint/10 bg-tint/[0.02] p-4">
          <h3 className="mb-1 text-sm font-bold text-foreground">อื่นๆ</h3>
          <ul className="divide-y divide-tint/[0.06]">
            {loose.map((t) => <TaskRow key={t.id} task={t} />)}
          </ul>
        </div>
      )}
    </div>
  );
}
