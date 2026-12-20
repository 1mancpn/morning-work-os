"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Task } from "@prisma/client";
import { updateTaskStage, moveTaskToColumn } from "@/lib/actions/tasks";
import { updateBoardColumns } from "@/lib/actions/projects";
import { TaskQuickView } from "@/components/tasks/task-quick-view";
import { type BoardColumn, type ColLink, paletteOf, PALETTE } from "@/lib/projects/boards";
import { TaskHoverCard } from "@/components/tasks/task-hover-card";
import { PriorityIcon } from "@/components/tasks/priority-icon";

type BoardRef = { key: string; label: string };
import { cn, formatThaiDateShort } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Clock, Settings2, Plus, Trash2, GripVertical, Check, X, Link2 } from "lucide-react";
import { toast } from "sonner";

type Person = { id: string; name: string | null; image: string | null; position?: string | null };
type BoardTask = Task & { assignee?: Person | null; assignees?: Person[] };

const TYPE_LABEL: Record<string, string> = { todo: "รอทำ (To Do)", active: "กำลังทำ", done: "เสร็จ (Done)", cancel: "ยกเลิก (Cancel)" };

// Per-board workflow Kanban with per-project customizable columns. Dragging a
// card sets the task's `stage` (= column id); the column's type drives status.
// Click-and-drag to pan the board horizontally (desktop). Skips cards (draggable)
// and interactive controls so card drag-and-drop + buttons keep working.
function useDragScroll() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let down = false;
    let startX = 0;
    let startLeft = 0;
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const t = e.target as HTMLElement;
      if (t.closest('a,button,input,textarea,select,[role="button"],[draggable="true"]')) return;
      down = true;
      startX = e.pageX;
      startLeft = el.scrollLeft;
      el.style.cursor = "grabbing";
      el.style.userSelect = "none";
    };
    const onMove = (e: MouseEvent) => {
      if (!down) return;
      el.scrollLeft = startLeft - (e.pageX - startX);
    };
    const onUp = () => {
      down = false;
      el.style.cursor = "";
      el.style.userSelect = "";
    };
    el.addEventListener("mousedown", onDown);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      el.removeEventListener("mousedown", onDown);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);
  return ref;
}

export function StageBoard({
  board,
  boards,
  tasks,
  columns,
  projectId,
  canManageBoard = false,
  onMove,
  mirrors = {},
  allColumns,
}: {
  board: string;
  boards: BoardRef[];
  tasks: BoardTask[];
  columns: BoardColumn[];
  projectId: string;
  canManageBoard?: boolean;
  onMove: (id: string, stage: string) => void;
  mirrors?: Record<string, BoardTask[]>; // colId → cards mirrored in from other boards
  allColumns?: Record<string, BoardColumn[]>;
}) {
  const boardLabel = (k: string) => boards.find((b) => b.key === k)?.label ?? k;
  const cols = columns;
  const colIds = new Set(cols.map((c) => c.id));
  const [over, setOver] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ t: BoardTask; x: number; y: number } | null>(null);
  const [quickId, setQuickId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [, start] = useTransition();
  const router = useRouter();
  const scrollRef = useDragScroll();
  const dragging = dragId !== null;

  const columnOf = (t: BoardTask) => (t.stage && colIds.has(t.stage) ? t.stage : cols[0]?.id);

  const drop = (e: React.DragEvent, colId: string) => {
    e.preventDefault();
    setOver(null);
    setDragId(null); // clear the lift immediately (onDragEnd can be flaky after a move)
    setHover(null);
    const id = e.dataTransfer.getData("task-id");
    const t = tasks.find((x) => x.id === id);
    if (t) {
      // Native card — move within this board.
      if (columnOf(t) === colId) return;
      const prev = t.stage;
      onMove(id, colId);
      start(async () => {
        try {
          await updateTaskStage(id, colId);
        } catch (err) {
          onMove(id, prev ?? cols[0].id);
          toast.error(err instanceof Error ? err.message : "ล้มเหลว");
        }
      });
      return;
    }
    // Mirrored card from another board — adopt it onto this board.
    if (!id) return;
    start(async () => {
      try {
        await moveTaskToColumn(id, board, colId);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "ล้มเหลว");
      }
    });
  };

  return (
    <>
      {canManageBoard && (
        <div className="mb-2 flex justify-end">
          <button type="button" onClick={() => setSettingsOpen(true)} className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-2.5 py-1 text-xs text-muted-foreground transition hover:bg-tint/10">
            <Settings2 className="size-3.5" /> ตั้งค่าคอลัมน์
          </button>
        </div>
      )}

      <div ref={scrollRef} className="flex gap-3 overflow-x-auto pb-3 md:cursor-grab">
        {cols.map((col) => {
          const items = tasks.filter((t) => columnOf(t) === col.id);
          const mirroredItems = mirrors[col.id] ?? [];
          const isOver = over === col.id;
          const pal = paletteOf(col.color);
          const linked = (col.links?.length ?? 0) > 0 || mirroredItems.length > 0;
          const empty = items.length + mirroredItems.length === 0;
          return (
            <div
              key={col.id}
              onDragOver={(e) => { e.preventDefault(); setOver(col.id); }}
              onDragLeave={() => setOver((c) => (c === col.id ? null : c))}
              onDrop={(e) => drop(e, col.id)}
              className={cn(
                "flex max-h-[68vh] min-h-[160px] w-64 shrink-0 flex-col overflow-hidden rounded-xl border bg-tint/[0.02] transition-colors",
                isOver ? "border-emerald-400/50 bg-emerald-500/[0.07]" : "border-tint/10",
              )}
            >
              {/* color accent bar */}
              <div className={cn("h-1 w-full shrink-0", pal.dot)} />
              <div className={cn("flex items-center justify-between px-2.5 py-1.5 text-xs font-semibold", pal.text)}>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className={cn("size-2 shrink-0 rounded-full", pal.dot)} />
                  <span className="truncate">{col.label}</span>
                  {linked && <Link2 className="size-3 shrink-0 text-muted-foreground" />}
                </span>
                <span className="rounded-full bg-tint/10 px-1.5 text-[10px] tabular-nums text-muted-foreground">{items.length + mirroredItems.length}</span>
              </div>
              <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2 pt-1">
                {items.map((t) => <StageCard key={t.id} t={t} dragId={dragId} setDragId={setDragId} onOpen={() => setQuickId(t.id)} onHover={setHover} />)}
                {mirroredItems.map((t) => <StageCard key={`m-${t.id}`} t={t} dragId={dragId} setDragId={setDragId} onOpen={() => setQuickId(t.id)} onHover={setHover} mirrorFrom={t.board ? boardLabel(t.board) : "?"} />)}
                {empty && (
                  <div className={cn(
                    "flex flex-1 items-center justify-center rounded-lg border border-dashed px-2 py-6 text-center text-[11px] transition-colors",
                    isOver ? "border-emerald-400/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200" : dragging ? "border-tint/20 text-muted-foreground" : "border-tint/10 text-muted-foreground",
                  )}>
                    {isOver ? "วางที่นี่" : dragging ? "ลากมาวางได้" : "— ว่าง —"}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {hover && !dragging && <TaskHoverCard t={hover.t} x={hover.x} y={hover.y} columns={cols} />}

      <TaskQuickView taskId={quickId} open={quickId !== null} onOpenChange={(o) => { if (!o) setQuickId(null); }} />
      {settingsOpen && (
        <ColumnSettings projectId={projectId} board={board} boards={boards} initial={cols} allColumns={allColumns} onClose={() => setSettingsOpen(false)} />
      )}
    </>
  );
}

function StageCard({ t, onOpen, mirrorFrom, dragId, setDragId, onHover }: { t: BoardTask; onOpen: () => void; mirrorFrom?: string; dragId?: string | null; setDragId?: (id: string | null) => void; onHover?: (h: { t: BoardTask; x: number; y: number } | null) => void }) {
  const due = t.dueDate ? new Date(t.dueDate) : null;
  const now = Date.now();
  const overdue = due && due.getTime() < now && t.status !== "DONE" && t.status !== "CANCELLED";
  const soon = due && !overdue && due.getTime() - now < 3 * 86400000;
  const isDragging = dragId === t.id;
  return (
    <div
      draggable
      onDragStart={(e) => { e.dataTransfer.setData("task-id", t.id); e.dataTransfer.effectAllowed = "move"; setDragId?.(t.id); onHover?.(null); }}
      onDragEnd={() => setDragId?.(null)}
      onMouseEnter={(e) => onHover?.({ t, x: e.clientX, y: e.clientY })}
      onMouseMove={(e) => onHover?.({ t, x: e.clientX, y: e.clientY })}
      onMouseLeave={() => onHover?.(null)}
      className={cn(
        "group relative cursor-grab rounded-md border p-2 shadow-sm transition active:cursor-grabbing hover:border-tint/25 hover:shadow-md hover:shadow-black/20",
        mirrorFrom ? "border-dashed border-sky-500/40 bg-sky-500/[0.05]" : "border-tint/10 bg-card/60",
        isDragging && "opacity-50 ring-2 ring-emerald-400/50",
      )}
    >
      {/* grip affordance — appears on hover */}
      <span className="pointer-events-none absolute right-1 top-1 text-muted-foreground opacity-0 transition group-hover:opacity-100">
        <GripVertical className="size-3.5" />
      </span>
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <div className="flex items-center gap-1.5 pr-3">
          <PriorityIcon priority={t.priority} className="size-3" />
          <span className="shrink-0 font-mono text-[9px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
          <span className={cn("flex-1 truncate text-xs", t.status === "DONE" && "text-muted-foreground line-through")}>{t.title}</span>
        </div>
        {t.tags.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {t.tags.map((tag) => (
              <span key={tag} className="inline-flex items-center rounded bg-violet-500/15 px-1.5 py-0.5 text-[9px] text-violet-700 dark:text-violet-200">{tag}</span>
            ))}
          </div>
        )}
        {mirrorFrom && (
          <span className="mt-1 inline-flex items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] text-sky-700 dark:text-sky-200"><Link2 className="size-2.5" /> จาก {mirrorFrom}</span>
        )}
        <div className="mt-1.5 flex items-center justify-between gap-1">
          {due ? (
            <span className={cn("inline-flex items-center gap-0.5 text-[9px]", overdue ? "text-red-600 dark:text-red-300" : soon ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground")}>
              <Clock className="size-2.5" /> {formatThaiDateShort(due)}
            </span>
          ) : (
            <span />
          )}
          {(() => {
            const people = (t.assignees && t.assignees.length > 0) ? t.assignees : (t.assignee ? [t.assignee] : []);
            if (people.length === 0) return null;
            return (
              <div className="flex shrink-0 -space-x-1.5">
                {people.slice(0, 3).map((p) => (
                  <Avatar key={p.id} className="size-4 border border-border" title={`${p.name ?? "ไม่ระบุ"}${p.position ? ` · ${p.position}` : ""}`}>
                    {p.image && <AvatarImage src={p.image} />}
                    <AvatarFallback className="bg-muted text-[7px]">{p.name?.[0] ?? "?"}</AvatarFallback>
                  </Avatar>
                ))}
                {people.length > 3 && <span className="flex size-4 items-center justify-center rounded-full border border-border bg-muted text-[7px] text-muted-foreground">+{people.length - 3}</span>}
              </div>
            );
          })()}
        </div>
      </button>
    </div>
  );
}

const uid = () => `c_${Math.random().toString(36).slice(2, 10)}`;

function ColumnSettings({ projectId, board, boards, initial, allColumns, onClose }: { projectId: string; board: string; boards: BoardRef[]; initial: BoardColumn[]; allColumns?: Record<string, BoardColumn[]>; onClose: () => void }) {
  const [cols, setCols] = useState<BoardColumn[]>(initial.map((c) => ({ ...c, links: c.links ? [...c.links] : undefined })));
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [linkFor, setLinkFor] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const boardLabel = (k: string) => boards.find((b) => b.key === k)?.label ?? k;
  const otherBoards = boards.map((b) => b.key).filter((b) => b !== board);

  const patch = (i: number, p: Partial<BoardColumn>) => setCols((cs) => cs.map((c, idx) => (idx === i ? { ...c, ...p } : c)));
  const remove = (i: number) => setCols((cs) => cs.filter((_, idx) => idx !== i));
  const add = () => setCols((cs) => [...cs, { id: uid(), label: "คอลัมน์ใหม่", color: "zinc", type: "active" }]);

  const addLink = (i: number, link: ColLink) => patch(i, { links: [...(cols[i].links ?? []).filter((l) => !(l.board === link.board && l.colId === link.colId)), link] });
  const removeLink = (i: number, link: ColLink) => patch(i, { links: (cols[i].links ?? []).filter((l) => !(l.board === link.board && l.colId === link.colId)) });

  const reorder = (from: number, to: number) => {
    if (from === to) return;
    setCols((cs) => {
      const next = [...cs];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
  };

  const labelOf = (b: string, colId: string) => allColumns?.[b]?.find((c) => c.id === colId)?.label ?? colId;

  const save = () => {
    if (cols.length === 0) { toast.error("ต้องมีอย่างน้อย 1 คอลัมน์"); return; }
    if (cols.some((c) => !c.label.trim())) { toast.error("ชื่อคอลัมน์ห้ามว่าง"); return; }
    start(async () => {
      try {
        await updateBoardColumns(projectId, board, cols.map((c) => ({ id: c.id, label: c.label.trim(), color: c.color, type: c.type, links: c.links })));
        toast.success("บันทึกคอลัมน์แล้ว");
        onClose();
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-tint/10 bg-card p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">ตั้งค่าคอลัมน์ — บอร์ด {boardLabel(board)}</h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
        </div>
        <p className="mb-3 text-[11px] text-muted-foreground">ลากเพื่อสลับลำดับ · type มีผลกับ % โปรเจกต์ (Done/Cancel) · 🔗 เชื่อมคอลัมน์ไปบอร์ดอื่น = การ์ดในคอลัมน์นี้จะโผล่ที่บอร์ดนั้นด้วย</p>

        <div className="space-y-1.5">
          {cols.map((c, i) => (
            <div
              key={c.id}
              draggable
              onDragStart={() => setDragIdx(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (dragIdx !== null) reorder(dragIdx, i); setDragIdx(null); }}
              className="rounded-lg border border-tint/10 bg-tint/[0.02] p-2"
            >
              <div className="flex items-center gap-2">
                <span className="cursor-grab text-muted-foreground active:cursor-grabbing"><GripVertical className="size-4" /></span>
                <span className={cn("size-3 shrink-0 rounded-full", paletteOf(c.color).dot)} />
                <Input value={c.label} onChange={(e) => patch(i, { label: e.target.value })} className="h-8 flex-1" placeholder="ชื่อคอลัมน์" />
                <Select value={c.color} onValueChange={(v) => patch(i, { color: v })}>
                  <SelectTrigger size="sm" className="h-8 w-[112px] text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{PALETTE.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={c.type} onValueChange={(v) => patch(i, { type: v as BoardColumn["type"] })}>
                  <SelectTrigger size="sm" className="h-8 w-[120px] text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
                <button type="button" onClick={() => setLinkFor(linkFor === i ? null : i)} title="เชื่อมบอร์ด" className={cn("shrink-0 rounded p-1 transition", (c.links?.length ?? 0) > 0 ? "text-sky-600 dark:text-sky-300" : "text-muted-foreground hover:text-muted-foreground")}><Link2 className="size-4" /></button>
                <button type="button" onClick={() => remove(i)} className="shrink-0 rounded p-1 text-muted-foreground hover:text-red-600 dark:text-red-400"><Trash2 className="size-4" /></button>
              </div>

              {(c.links?.length ?? 0) > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 pl-8">
                  {c.links!.map((l) => (
                    <span key={`${l.board}-${l.colId}`} className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] text-sky-700 dark:text-sky-200">
                      <Link2 className="size-3" /> {boardLabel(l.board)} · {labelOf(l.board, l.colId)}
                      <button type="button" onClick={() => removeLink(i, l)} className="hover:text-red-600 dark:text-red-300"><X className="size-3" /></button>
                    </span>
                  ))}
                </div>
              )}

              {linkFor === i && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-md border border-tint/10 bg-black/20 p-2 pl-8">
                  <span className="text-[11px] text-muted-foreground">เชื่อมไป:</span>
                  {otherBoards.map((b) => (
                    <div key={b} className="flex items-center gap-1">
                      <span className="text-[11px] text-muted-foreground">{boardLabel(b)}</span>
                      <Select value="" onValueChange={(v) => { if (v) addLink(i, { board: b, colId: v }); }}>
                        <SelectTrigger size="sm" className="h-7 w-[130px] text-[11px]"><SelectValue placeholder="+ คอลัมน์…" /></SelectTrigger>
                        <SelectContent>{(allColumns?.[b] ?? []).map((tc) => <SelectItem key={tc.id} value={tc.id}>{tc.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <Button type="button" variant="outline" size="sm" className="mt-2 gap-1.5" onClick={add}><Plus className="size-4" /> เพิ่มคอลัมน์</Button>

        <div className="mt-4 flex justify-end gap-2 border-t border-tint/10 pt-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" className="gap-1.5" onClick={save} disabled={pending}><Check className="size-4" /> {pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </div>
      </div>
    </div>
  );
}
