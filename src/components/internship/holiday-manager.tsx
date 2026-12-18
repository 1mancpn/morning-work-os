"use client";

import { useMemo, useState, useTransition } from "react";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/date-picker";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CalendarDays, Plus, Repeat, Search, Sparkles, Trash2 } from "lucide-react";
import { createInternHoliday, deleteInternHoliday } from "@/lib/actions/internship-admin";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Holiday = {
  id: string;
  name: string;
  date: Date | string;
  description: string | null;
  recurring: boolean;
};

type EnrichedHoliday = Holiday & {
  dateObj: Date;
  diff: number;
  status: "past" | "today" | "upcoming";
};

const TH_MONTHS_FULL = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];
const TH_WEEKDAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const TH_WEEKDAYS_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function daysBetween(a: Date, b: Date) {
  return Math.round((a.getTime() - b.getTime()) / 86_400_000);
}

export function InternHolidayManager({ holidays: initial }: { holidays: Holiday[] }) {
  const [holidays, setHolidays] = useState(initial);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<Date | null>(null);
  const [recurring, setRecurring] = useState(false);
  const [query, setQuery] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const today = useMemo(() => startOfDay(new Date()), []);

  const enriched = useMemo<EnrichedHoliday[]>(() => {
    return holidays.map((h) => {
      const d = startOfDay(new Date(h.date));
      const diff = daysBetween(d, today);
      const status: EnrichedHoliday["status"] =
        diff < 0 ? "past" : diff === 0 ? "today" : "upcoming";
      return { ...h, dateObj: d, diff, status };
    });
  }, [holidays, today]);

  const upcoming = enriched.filter((h) => h.status !== "past");
  const next = upcoming[0];
  const recurringCount = holidays.filter((h) => h.recurring).length;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? enriched.filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          (h.description ?? "").toLowerCase().includes(q),
      )
    : enriched;

  const grouped = useMemo(() => {
    const map = new Map<string, EnrichedHoliday[]>();
    filtered.forEach((h) => {
      const key = `${h.dateObj.getFullYear()}-${h.dateObj.getMonth()}`;
      const arr = map.get(key) ?? [];
      arr.push(h);
      map.set(key, arr);
    });
    return Array.from(map.entries()).map(([key, items]) => {
      const [y, m] = key.split("-").map(Number);
      return { key, year: y, month: m, items };
    });
  }, [filtered]);

  const resetForm = () => {
    setDate(null);
    setRecurring(false);
  };

  const add = (fd: FormData) => {
    if (!date) {
      toast.error("กรุณาเลือกวันที่");
      return;
    }
    start(async () => {
      try {
        const h = await createInternHoliday({
          name: fd.get("name"),
          date: format(date, "yyyy-MM-dd"),
          description: fd.get("description") || null,
          recurring,
        });
        setHolidays((prev) =>
          [...prev, h as Holiday].sort(
            (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
          ),
        );
        toast.success("เพิ่มวันหยุดแล้ว");
        setOpen(false);
        resetForm();
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const del = (id: string, name: string) => {
    if (!confirm(`ลบ "${name}"?`)) return;
    start(async () => {
      await deleteInternHoliday(id);
      setHolidays((prev) => prev.filter((h) => h.id !== id));
      toast.success("ลบแล้ว");
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-4">
        <Card className="border-tint/10 bg-gradient-to-br from-amber-500/15 via-amber-500/[0.06] to-transparent md:col-span-2">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-3xl ring-1 ring-amber-400/20">
              {next?.status === "today" ? "🎊" : "🎉"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium uppercase tracking-wider text-amber-600 dark:text-amber-300/80">
                {next?.status === "today" ? "วันหยุดวันนี้" : "วันหยุดถัดไป"}
              </div>
              {next ? (
                <>
                  <div className="mt-0.5 truncate text-lg font-semibold">{next.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    วัน{TH_WEEKDAYS[next.dateObj.getDay()]}ที่ {next.dateObj.getDate()}{" "}
                    {TH_MONTHS_FULL[next.dateObj.getMonth()]} {next.dateObj.getFullYear() + 543}
                    {next.status === "upcoming" && (
                      <span className="text-amber-600 dark:text-amber-300/90"> • อีก {next.diff} วัน</span>
                    )}
                  </div>
                </>
              ) : (
                <div className="mt-1 text-sm text-muted-foreground">ไม่มีวันหยุดถัดไปในปีนี้</div>
              )}
            </div>
          </CardContent>
        </Card>

        <StatCard
          icon={<Sparkles className="size-4 text-emerald-600 dark:text-emerald-300" />}
          label="ที่กำลังจะถึง"
          value={upcoming.length}
        />
        <StatCard
          icon={<Repeat className="size-4 text-sky-600 dark:text-sky-300" />}
          label="ประจำปี"
          value={recurringCount}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาชื่อวันหยุด..."
            className="pl-9"
          />
        </div>
        <Button onClick={() => setOpen(true)} className="gap-1.5">
          <Plus className="size-4" /> เพิ่มวันหยุด
        </Button>
      </div>

      {grouped.length === 0 ? (
        <div className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
          <div className="mb-2 text-4xl">{q ? "🔍" : "🏖️"}</div>
          <p className="text-sm text-muted-foreground">
            {q ? `ไม่พบวันหยุดที่ตรงกับ "${query}"` : "ยังไม่มีวันหยุดในปีนี้"}
          </p>
          {!q && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOpen(true)}
              className="mt-4 gap-1.5"
            >
              <Plus className="size-4" /> เพิ่มวันหยุดแรก
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map((g) => (
            <section key={g.key} className="space-y-2">
              <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider">
                <span className="text-muted-foreground">
                  {TH_MONTHS_FULL[g.month]} {g.year + 543}
                </span>
                <div className="h-px flex-1 bg-tint/5" />
                <span className="text-muted-foreground">{g.items.length} วัน</span>
              </div>
              <div className="space-y-1.5">
                {g.items.map((h) => (
                  <HolidayRow key={h.id} h={h} onDelete={() => del(h.id, h.name)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>เพิ่มวันหยุด</DialogTitle>
            <DialogDescription>สำหรับฝั่งฝึกงาน</DialogDescription>
          </DialogHeader>
          <form action={add} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">ชื่อวันหยุด</Label>
              <Input id="name" name="name" required placeholder="เช่น วันแรงงาน" autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>วันที่</Label>
              <DatePicker value={date} onChange={(d) => setDate(d ?? null)} placeholder="เลือกวัน" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">รายละเอียด (ไม่บังคับ)</Label>
              <Textarea id="description" name="description" rows={2} />
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-tint/10 bg-tint/[0.02] p-3 text-sm transition hover:bg-tint/[0.04]">
              <Checkbox
                checked={recurring}
                onCheckedChange={(v) => setRecurring(!!v)}
                className="mt-0.5"
              />
              <span className="flex-1">
                <span className="flex items-center gap-1.5 font-medium">
                  <Repeat className="size-3.5 text-muted-foreground" /> ประจำปี
                </span>
                <span className="text-xs text-muted-foreground">เกิดซ้ำทุกปีในวันเดียวกัน</span>
              </span>
            </label>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                ยกเลิก
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "กำลังบันทึก..." : "บันทึก"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-5">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {icon}
          {label}
        </div>
        <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  );
}

function HolidayRow({
  h,
  onDelete,
}: {
  h: EnrichedHoliday;
  onDelete: () => void;
}) {
  const isPast = h.status === "past";
  const isToday = h.status === "today";

  return (
    <div
      className={cn(
        "group flex items-center gap-3 rounded-lg border p-3 transition",
        isToday
          ? "border-amber-400/30 bg-amber-400/[0.06] shadow-[0_0_0_1px_rgba(251,191,36,0.12)]"
          : isPast
            ? "border-tint/5 bg-tint/[0.01] opacity-60"
            : "border-tint/10 bg-tint/[0.02] hover:border-tint/15 hover:bg-tint/[0.04]",
      )}
    >
      <div
        className={cn(
          "flex size-12 shrink-0 flex-col items-center justify-center rounded-lg text-center",
          isToday
            ? "bg-amber-400/20 text-amber-700 dark:text-amber-100 ring-1 ring-amber-400/30"
            : "bg-tint/5 text-foreground",
        )}
      >
        <div className="text-[10px] leading-none text-muted-foreground">
          {TH_WEEKDAYS_SHORT[h.dateObj.getDay()]}
        </div>
        <div className="mt-0.5 text-lg font-semibold leading-none tabular-nums">
          {h.dateObj.getDate()}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate font-medium">{h.name}</span>
          {h.recurring && (
            <Badge
              variant="outline"
              className="gap-1 border-sky-400/20 bg-sky-400/10 text-[10px] text-sky-700 dark:text-sky-200"
            >
              <Repeat className="size-2.5" /> ประจำปี
            </Badge>
          )}
        </div>
        {h.description && (
          <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{h.description}</div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {isToday ? (
          <Badge className="border-0 bg-amber-400/20 text-amber-700 dark:text-amber-100">วันนี้</Badge>
        ) : h.status === "upcoming" && h.diff <= 30 ? (
          <span className="hidden whitespace-nowrap text-xs tabular-nums text-muted-foreground sm:inline">
            อีก {h.diff} วัน
          </span>
        ) : null}
        <button
          onClick={onDelete}
          className="rounded-md p-1.5 text-muted-foreground opacity-0 transition hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 focus:opacity-100 group-hover:opacity-100"
          aria-label="ลบวันหยุด"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </div>
  );
}
