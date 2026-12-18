"use client";

import { useState } from "react";
import { Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, startOfMonth, startOfWeek, addMonths } from "date-fns";
import { th } from "date-fns/locale";

const DAY_LABELS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

// ปฏิทินเดือนกลาง: grid 7 คอลัมน์ + ปุ่มเลื่อนเดือน + กล่อง "ยังไม่กำหนดวัน"
// generic over item type T — เดิม content/recruit มีโค้ดนี้เหมือนกันแทบ byte ต่อ byte
export function MonthCalendar<T>({
  items,
  getDate,
  renderEvent,
  onCreateOn,
  footerNote,
  unscheduledLabel = "ยังไม่กำหนดวัน",
}: {
  items: T[];
  getDate: (item: T) => string | null;
  renderEvent: (item: T) => React.ReactNode;
  onCreateOn?: (d: Date) => void;
  footerNote?: string;
  unscheduledLabel?: string;
}) {
  const [cursor, setCursor] = useState<Date | null>(null); // null => เดือนปัจจุบัน
  const base = cursor ?? new Date();
  const monthStart = startOfMonth(base);
  const days = eachDayOfInterval({ start: startOfWeek(monthStart, { weekStartsOn: 0 }), end: endOfWeek(endOfMonth(monthStart), { weekStartsOn: 0 }) });

  const scheduled = items.filter((c) => getDate(c));
  const unscheduled = items.filter((c) => !getDate(c));
  const dayItems = (d: Date) => scheduled.filter((c) => isSameDay(new Date(getDate(c)!), d));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-foreground">{format(monthStart, "LLLL yyyy", { locale: th })}</div>
        <div className="flex items-center gap-1">
          <Button type="button" size="sm" variant="outline" className="h-7 px-2" onClick={() => setCursor(addMonths(monthStart, -1))}><ChevronLeft className="size-4" /></Button>
          <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setCursor(new Date())}>วันนี้</Button>
          <Button type="button" size="sm" variant="outline" className="h-7 px-2" onClick={() => setCursor(addMonths(monthStart, 1))}><ChevronRight className="size-4" /></Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-tint/10 bg-tint/10 text-center">
        {DAY_LABELS.map((d) => <div key={d} className="bg-card py-1.5 text-[11px] text-muted-foreground">{d}</div>)}
        {days.map((d) => {
          const inMonth = isSameMonth(d, monthStart);
          const list = dayItems(d);
          return (
            <div key={d.toISOString()} className={cn("group/cell min-h-[96px] bg-card/60 p-1.5 text-left", !inMonth && "opacity-40")}>
              <div className="flex items-center justify-between">
                <span className={cn("text-[11px] tabular-nums", isToday(d) ? "flex size-5 items-center justify-center rounded-full bg-emerald-500 font-semibold text-muted-foreground/50" : "text-muted-foreground")}>{format(d, "d")}</span>
                {onCreateOn && <button type="button" onClick={() => onCreateOn(d)} className="text-muted-foreground opacity-0 transition hover:text-foreground group-hover/cell:opacity-100"><Plus className="size-3" /></button>}
              </div>
              <div className="mt-1 space-y-1">
                {list.slice(0, 3).map((c, i) => <div key={i}>{renderEvent(c)}</div>)}
                {list.length > 3 && <div className="px-1 text-[10px] text-muted-foreground">+{list.length - 3} อื่น ๆ</div>}
              </div>
            </div>
          );
        })}
      </div>

      {footerNote && <p className="text-[11px] text-muted-foreground">{footerNote}</p>}

      {unscheduled.length > 0 && (
        <div className="rounded-lg border border-dashed border-tint/10 bg-tint/[0.02] p-3">
          <div className="mb-2 text-[11px] text-muted-foreground">{unscheduledLabel} ({unscheduled.length})</div>
          <div className="space-y-1">
            {unscheduled.map((c, i) => <div key={i}>{renderEvent(c)}</div>)}
          </div>
        </div>
      )}
    </div>
  );
}
