"use client";

import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { useColumnDnd } from "@/components/common/use-column-dnd";

export type KanbanColumnMeta = { label: string; dot: string };

// กระดาน Kanban กลาง: drag-drop ย้ายการ์ดข้ามคอลัมน์สถานะ
// generic over item type T และ status enum S — เดิม content/recruit เขียนซ้ำกันเกือบเป๊ะ
export function KanbanBoard<T, S extends string>({
  columns,
  items,
  getId,
  getStatus,
  columnMeta,
  onMove,
  renderCard,
}: {
  columns: S[];
  items: T[];
  getId: (item: T) => string;
  getStatus: (item: T) => S;
  columnMeta: (status: S) => KanbanColumnMeta;
  onMove: (id: string, status: S) => void;
  renderCard: (item: T) => React.ReactNode;
}) {
  const dnd = useColumnDnd<S>(onMove);
  const dragging = dnd.dragging;

  return (
    <div className="flex gap-3 overflow-x-auto pb-3">
      {columns.map((status) => {
        const cards = items.filter((c) => getStatus(c) === status);
        const isOver = dnd.isOver(status);
        const meta = columnMeta(status);
        return (
          <div
            key={status}
            {...dnd.columnProps(status)}
            className={cn(
              "flex max-h-[72vh] min-h-[160px] w-72 shrink-0 flex-col overflow-hidden rounded-xl border bg-tint/[0.02] transition-colors",
              isOver ? "border-emerald-400/50 bg-emerald-500/[0.07]" : "border-tint/10",
            )}
          >
            <div className={cn("h-1 w-full shrink-0", meta.dot)} />
            <div className="flex items-center justify-between px-2.5 py-1.5 text-xs font-semibold">
              <span className="flex min-w-0 items-center gap-1.5 text-foreground"><span className={cn("size-2 shrink-0 rounded-full", meta.dot)} /> <span className="truncate">{meta.label}</span></span>
              <span className="rounded-full bg-tint/10 px-1.5 text-[10px] tabular-nums text-muted-foreground">{cards.length}</span>
            </div>
            <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2 pt-1">
              {cards.map((c) => {
                const id = getId(c);
                const isDragging = dnd.dragId === id;
                return (
                  <div
                    key={id}
                    {...dnd.cardProps(id)}
                    className={cn(
                      "group relative cursor-grab rounded-md border border-tint/10 bg-card/60 p-2 shadow-sm transition active:cursor-grabbing hover:border-tint/25 hover:shadow-md hover:shadow-black/20",
                      isDragging && "rotate-[1deg] opacity-40 ring-2 ring-emerald-400/50",
                    )}
                  >
                    <span className="pointer-events-none absolute right-1 top-1 text-muted-foreground opacity-0 transition group-hover:opacity-100"><GripVertical className="size-3.5" /></span>
                    {renderCard(c)}
                  </div>
                );
              })}
              {cards.length === 0 && (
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
  );
}
