import { Play, Send, CalendarX2 } from "lucide-react";
import type { Recruit } from "@/components/recruit/recruit-dialog";
import { sourceLabel, sourceDot } from "@/lib/recruit/meta";
import { cn } from "@/lib/utils";

// ชิ้นส่วนการ์ดที่ใช้ร่วมกันทั้ง list / kanban / calendar ของ recruit

// วันที่การ์ดวางในปฏิทิน: ยึดวันลงประกาศก่อน ถ้ายังไม่กำหนดใช้วันเริ่มร่าง
export const calDate = (r: Recruit) => r.publishAt ?? r.startAt;

// "25 พ.ค. 69"
export const dm = (d: string) => new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(d));

export function SourceTag({ r }: { r: Recruit }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-1.5 rounded-full", sourceDot(r.source))} />
      <span className="text-muted-foreground">{sourceLabel(r.source)}</span>
    </span>
  );
}

export function DateChips({ r }: { r: Recruit }) {
  return (
    <>
      {r.startAt && <span className="inline-flex items-center gap-1 text-muted-foreground"><Play className="size-2.5" /> ร่าง {dm(r.startAt)}</span>}
      {r.publishAt && <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300/80"><Send className="size-2.5" /> ลง {dm(r.publishAt)}</span>}
      {r.closeAt && <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-300/80"><CalendarX2 className="size-2.5" /> ปิด {dm(r.closeAt)}</span>}
    </>
  );
}
