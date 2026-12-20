"use client";

import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sunrise, Moon, ClipboardList, FileText, AlertTriangle, History, MapPin } from "lucide-react";
import { WorkLocationBadge } from "@/components/checkin/checkin-form";
import { cn, formatThaiDate, formatTime } from "@/lib/utils";
import { nearestOffice, formatDistance } from "@/lib/checkin/geofence";

export type CheckinHist = {
  id: string;
  type: "MORNING" | "EVENING";
  createdAt: string;
  plan: string | null;
  summary: string | null;
  blockers: string | null;
  needsHelp: boolean;
  mood: number | null;
  workLocation: "ONSITE" | "WFH" | null;
  lat: number | null;
  lng: number | null;
};

const monthKey = (iso: string) => iso.slice(0, 7); // YYYY-MM
const monthLabel = (k: string) => {
  const [y, m] = k.split("-").map(Number);
  return new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric", timeZone: "Asia/Bangkok" }).format(new Date(y, m - 1, 1));
};

export function CheckinHistoryModal({ name, checkins }: { name: string; checkins: CheckinHist[] }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"all" | "MORNING" | "EVENING">("all");
  const [month, setMonth] = useState<string>("all");
  const [loc, setLoc] = useState<"all" | "ONSITE" | "WFH">("all");
  const [problemsOnly, setProblemsOnly] = useState(false);

  const months = useMemo(() => Array.from(new Set(checkins.map((c) => monthKey(c.createdAt)))).sort().reverse(), [checkins]);

  const filtered = checkins.filter((c) =>
    (type === "all" || c.type === type) &&
    (month === "all" || monthKey(c.createdAt) === month) &&
    (loc === "all" || c.workLocation === loc) &&
    (!problemsOnly || c.needsHelp || !!c.blockers),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-300 hover:underline">
          <History className="size-3.5" /> ดูทั้งหมด ({checkins.length})
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[88dvh] gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-tint/10 px-4 py-3">
          <DialogTitle className="text-sm">ประวัติเช็คอิน — {name}</DialogTitle>
        </DialogHeader>

        {/* filters */}
        <div className="flex flex-wrap items-center gap-2 border-b border-tint/10 px-4 py-2.5">
          <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
            <SelectTrigger size="sm" className="h-8 w-auto text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">เช้า + เย็น</SelectItem>
              <SelectItem value="MORNING">เช้า</SelectItem>
              <SelectItem value="EVENING">เย็น</SelectItem>
            </SelectContent>
          </Select>
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger size="sm" className="h-8 w-auto text-xs"><SelectValue placeholder="ทุกเดือน" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ทุกเดือน</SelectItem>
              {months.map((m) => <SelectItem key={m} value={m}>{monthLabel(m)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={loc} onValueChange={(v) => setLoc(v as typeof loc)}>
            <SelectTrigger size="sm" className="h-8 w-auto text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ทุกสถานที่</SelectItem>
              <SelectItem value="ONSITE">ออฟฟิศ</SelectItem>
              <SelectItem value="WFH">WFH</SelectItem>
            </SelectContent>
          </Select>
          <button type="button" onClick={() => setProblemsOnly((v) => !v)}
            className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition", problemsOnly ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300" : "border-tint/10 text-muted-foreground hover:text-foreground")}>
            <AlertTriangle className="size-3.5" /> เฉพาะที่มีปัญหา
          </button>
          <span className="ml-auto text-xs text-muted-foreground">{filtered.length} รายการ</span>
        </div>

        {/* list */}
        <div className="max-h-[60dvh] space-y-2 overflow-y-auto p-4">
          {filtered.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">ไม่พบเช็คอินตามเงื่อนไข</p>}
          {filtered.map((c) => (
            <div key={c.id} className="rounded-lg border border-tint/5 bg-tint/[0.02] p-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                  {c.type === "MORNING" ? <Sunrise className="size-3.5 text-amber-600 dark:text-amber-300" /> : <Moon className="size-3.5 text-sky-600 dark:text-sky-300" />}
                  {c.type === "MORNING" ? "เช้า" : "เย็น"}
                </span>
                {c.workLocation && <WorkLocationBadge value={c.workLocation} />}
                {c.workLocation === "ONSITE" && c.lat != null && c.lng != null && (() => {
                  const near = nearestOffice(c.lat, c.lng);
                  return (
                    <span className={cn("inline-flex items-center gap-0.5", near.within ? "text-emerald-600 dark:text-emerald-300/80" : "text-amber-600 dark:text-amber-300")}>
                      <MapPin className="size-3" /> {near.office.name} · ห่าง {formatDistance(near.distance)}
                    </span>
                  );
                })()}
                {c.mood != null && <span className="text-muted-foreground">อารมณ์ {c.mood}/5</span>}
                <span className="ml-auto font-mono text-[10px] text-muted-foreground">{formatThaiDate(new Date(c.createdAt))} {formatTime(new Date(c.createdAt))}</span>
              </div>
              {c.plan && <div className="mt-1 flex gap-1.5 text-muted-foreground"><ClipboardList className="mt-0.5 size-3 shrink-0 text-muted-foreground" /> {c.plan}</div>}
              {c.summary && <div className="mt-1 flex gap-1.5 text-muted-foreground"><FileText className="mt-0.5 size-3 shrink-0 text-muted-foreground" /> {c.summary}</div>}
              {c.blockers && <div className="mt-1 flex gap-1.5 text-amber-600 dark:text-amber-300"><AlertTriangle className="mt-0.5 size-3 shrink-0" /> {c.blockers}</div>}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
