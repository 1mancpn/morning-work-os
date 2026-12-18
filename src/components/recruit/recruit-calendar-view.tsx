"use client";

import { MonthCalendar } from "@/components/common/month-calendar";
import { calDate } from "@/components/recruit/recruit-card-bits";
import type { Recruit } from "@/components/recruit/recruit-dialog";
import { STATUS_META, sourceDot } from "@/lib/recruit-meta";
import { cn } from "@/lib/utils";

export function RecruitCalendarView({ items, onCreateOn, onEdit }: { items: Recruit[]; onCreateOn: (d: Date) => void; onEdit: (r: Recruit) => void }) {
  return (
    <MonthCalendar
      items={items}
      getDate={calDate}
      onCreateOn={onCreateOn}
      footerNote="วันในปฏิทินยึดวันลงประกาศ (ถ้ายังไม่กำหนด จะใช้วันเริ่มร่าง)"
      renderEvent={(r) => (
        <button type="button" onClick={() => onEdit(r)} title={r.title}
          className={cn("flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[10px] hover:brightness-125", STATUS_META[r.status].cls)}>
          <span className={cn("size-1.5 shrink-0 rounded-full", sourceDot(r.source))} />
          <span className="truncate">{r.title}</span>
        </button>
      )}
    />
  );
}
