"use client";

import { useState } from "react";

// Headless drag-and-drop logic shared by every column board (generic KanbanBoard,
// the /tasks board, the project board kanban). Owns only the drag STATE + DOM event
// wiring — presentation stays in each board. Move-between-columns only.
export function useColumnDnd<S extends string>(
  onMove: (id: string, col: S) => void,
  opts?: { onDragStartExtra?: () => void; onDropExtra?: () => void },
) {
  const [overCol, setOverCol] = useState<S | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const dragging = dragId !== null;

  const columnProps = (col: S) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOverCol(col); },
    onDragLeave: () => setOverCol((c) => (c === col ? null : c)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOverCol(null);
      setDragId(null);
      opts?.onDropExtra?.();
      const id = e.dataTransfer.getData("kanban-id");
      if (id) onMove(id, col);
    },
  });

  const cardProps = (id: string) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData("kanban-id", id);
      e.dataTransfer.effectAllowed = "move";
      setDragId(id);
      opts?.onDragStartExtra?.();
    },
    onDragEnd: () => setDragId(null),
  });

  return { overCol, dragId, dragging, columnProps, cardProps, isOver: (col: S) => overCol === col };
}
