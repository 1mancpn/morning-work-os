"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CalendarAttendeePicker } from "@/components/calendar/calendar-attendee-picker";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { toast } from "sonner";
import {
  Plus,
  RefreshCw,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  List,
  LayoutGrid,
  Pin,
  Target,
  Cake,
  PartyPopper,
  Sunrise,
  Moon,
  Umbrella,
  Check,
  X,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { taskHref } from "@/lib/tasks/href";
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  isWeekend,
  startOfMonth,
  startOfWeek,
  isBefore,
} from "date-fns";
import { th } from "date-fns/locale";
import type { GCalEvent, Holiday, Leave, MyTask, MyGoal, CheckinInfo, PersonalEvent, CrmActivityEvent } from "@/components/calendar/calendar-types";
import { DAY_LABELS, TaskChip, GoalChip, PersonalChip, HolidayChip, LeaveChip, LeaveDetailRow, EventChip, EventRow, CrmChip } from "@/components/calendar/calendar-bits";

export function CalendarView() {
  const [view, setView] = useState<"month" | "list">("month");
  const [events, setEvents] = useState<GCalEvent[] | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [canViewLeaveDetails, setCanViewLeaveDetails] = useState(false);
  const [myTasks, setMyTasks] = useState<MyTask[]>([]);
  const [myGoals, setMyGoals] = useState<MyGoal[]>([]);
  const [crmActs, setCrmActs] = useState<CrmActivityEvent[]>([]);
  const [checkins, setCheckins] = useState<CheckinInfo[]>([]);
  const [personal, setPersonal] = useState<PersonalEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [anchor, setAnchor] = useState(() => new Date());
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [eventStart, setEventStart] = useState<Date | null>(null);
  const [eventEnd, setEventEnd] = useState<Date | null>(null);
  const [attendees, setAttendees] = useState<string[]>([]);

  const range = useMemo(() => {
    const from = startOfWeek(startOfMonth(anchor), { weekStartsOn: 0 });
    const to = endOfWeek(endOfMonth(anchor), { weekStartsOn: 0 });
    return { from, to };
  }, [anchor]);

  const load = () => {
    start(async () => {
      setError(null);
      const from = range.from.toISOString();
      const to = range.to.toISOString();
      // Fire both requests; don't fail the whole view if Google Calendar has issues
      const [evRes, overlayRes] = await Promise.allSettled([
        fetch(`/api/calendar?from=${from}&to=${to}`).then((r) => r.json().then((j) => ({ ok: r.ok, ...j }))),
        fetch(`/api/calendar/overlays?from=${from}&to=${to}`).then((r) => r.json().then((j) => ({ ok: r.ok, ...j }))),
      ]);
      if (evRes.status === "fulfilled" && evRes.value.ok) setEvents(evRes.value.events ?? []);
      else if (evRes.status === "fulfilled") setError(evRes.value.error ?? "Calendar error");
      else setEvents([]);

      if (overlayRes.status === "fulfilled" && overlayRes.value.ok) {
        setHolidays(overlayRes.value.holidays ?? []);
        setLeaves(overlayRes.value.leaves ?? []);
        setMyTasks(overlayRes.value.tasks ?? []);
        setMyGoals(overlayRes.value.goals ?? []);
        setCrmActs(overlayRes.value.crmActivities ?? []);
        setCheckins(overlayRes.value.checkins ?? []);
        setPersonal(overlayRes.value.personal ?? []);
        setCanViewLeaveDetails(!!overlayRes.value.canViewLeaveDetails);
      }
    });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchor]);

  const create = async (fd: FormData) => {
    const title = String(fd.get("title") ?? "");
    if (!title || !eventStart || !eventEnd) {
      toast.error("กรอกข้อมูลให้ครบ");
      return;
    }
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: fd.get("description"),
          location: fd.get("location"),
          start: eventStart.toISOString(),
          end: eventEnd.toISOString(),
          attendees,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      toast.success(
        attendees.length > 0
          ? `สร้าง event + ส่งคำเชิญให้ ${attendees.length} คน`
          : "สร้าง event ใน Google Calendar แล้ว",
      );
      setOpen(false);
      setEventStart(null);
      setEventEnd(null);
      setAttendees([]);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ล้มเหลว");
    }
  };

  const removeEvent = async (id: string, title: string) => {
    if (!confirm(`ลบ event "${title}" ใน Google Calendar?`)) return;
    // Optimistic update
    const prev = events;
    setEvents((evs) => evs?.filter((e) => e.id !== id) ?? evs);
    try {
      const res = await fetch(`/api/calendar/${encodeURIComponent(id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "ล้มเหลว");
      toast.success("ลบ event แล้ว");
    } catch (e) {
      setEvents(prev);
      toast.error(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
    }
  };

  const days = useMemo(() => eachDayOfInterval({ start: range.from, end: range.to }), [range]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, GCalEvent[]>();
    for (const e of events ?? []) {
      const start = new Date(e.start);
      const end = new Date(e.end);
      // Iterate every calendar date this event touches so multi-day events
      // appear on each day, not only the starting day.
      const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      // Google Calendar all-day events have exclusive end (e.g., start=Mon, end=Wed means Mon+Tue)
      if (e.allDay && end.getTime() > start.getTime()) {
        endDay.setDate(endDay.getDate() - 1);
      }
      while (cursor <= endDay) {
        const key = format(cursor, "yyyy-MM-dd");
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(e);
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
    }
    return map;
  }, [events]);

  const dayEvents = (d: Date) => eventsByDay.get(format(d, "yyyy-MM-dd")) ?? [];

  const dayHolidays = (d: Date) => {
    const key = format(d, "yyyy-MM-dd");
    return holidays.filter((h) => {
      const start = h.date.slice(0, 10);
      const end = (h.endDate ?? h.date).slice(0, 10);
      return key >= start && key <= end;
    });
  };

  const dayLeaves = (d: Date) => {
    const key = format(d, "yyyy-MM-dd");
    return leaves.filter((l) => {
      const start = l.startDate.slice(0, 10);
      const end = l.endDate.slice(0, 10);
      return key >= start && key <= end;
    });
  };

  // งานแสดงตลอดช่วงทำงาน: ตั้งแต่วันเริ่ม/วันสร้าง → วันส่ง
  const dayTasks = (d: Date) => {
    const key = format(d, "yyyy-MM-dd");
    return myTasks.filter((t) => {
      const start = (t.startedAt ?? t.createdAt).slice(0, 10);
      const due = t.dueDate.slice(0, 10);
      const s = start <= due ? start : due; // กันกรณีข้อมูลเพี้ยน
      return key >= s && key <= due;
    });
  };
  const isDueDay = (t: MyTask, d: Date) => t.dueDate.slice(0, 10) === format(d, "yyyy-MM-dd");

  const dayGoals = (d: Date) => {
    const key = format(d, "yyyy-MM-dd");
    return myGoals.filter((g) => g.periodEnd.slice(0, 10) === key);
  };

  const dayCheckin = (d: Date) => {
    const key = format(d, "yyyy-MM-dd");
    return checkins.find((c) => c.date === key);
  };

  const dayPersonal = (d: Date) => {
    const key = format(d, "yyyy-MM-dd");
    return personal.filter((p) => p.date === key);
  };

  const dayCrm = (d: Date) => {
    const key = format(d, "yyyy-MM-dd");
    return crmActs.filter((a) => a.dueAt.slice(0, 10) === key);
  };

  const goPrev = () => setAnchor((a) => new Date(a.getFullYear(), a.getMonth() - 1, 1));
  const goNext = () => setAnchor((a) => new Date(a.getFullYear(), a.getMonth() + 1, 1));
  const goToday = () => setAnchor(new Date());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={goPrev} className="size-8 border-tint/10 bg-tint/5">
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={goToday} className="text-xs">
            วันนี้
          </Button>
          <Button size="icon" variant="outline" onClick={goNext} className="size-8 border-tint/10 bg-tint/5">
            <ChevronRight className="size-4" />
          </Button>
          <h2 className="ml-2 text-lg font-semibold">{format(anchor, "MMMM yyyy", { locale: th })}</h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-tint/10 bg-tint/5 p-0.5">
            <button
              onClick={() => setView("month")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition",
                view === "month" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <LayoutGrid className="size-3.5" /> เดือน
            </button>
            <button
              onClick={() => setView("list")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition",
                view === "list" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <List className="size-3.5" /> รายการ
            </button>
          </div>
          <Button onClick={load} variant="outline" size="icon" disabled={pending} className="size-8 border-tint/10 bg-tint/5">
            <RefreshCw className={cn("size-4", pending && "animate-spin")} />
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1.5">
                <Plus className="size-4" /> สร้าง
              </Button>
            </DialogTrigger>
            <DialogContent aria-describedby={undefined} className="sm:max-w-md">
              <DialogHeader><DialogTitle>สร้าง Event ใน Google Calendar</DialogTitle></DialogHeader>
              <form action={create} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="title">ชื่อ Event</Label>
                  <Input id="title" name="title" required autoFocus placeholder="Daily standup" />
                </div>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>เริ่ม</Label>
                    <DateTimePicker
                      value={eventStart}
                      onChange={(d) => setEventStart(d ?? null)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>สิ้นสุด</Label>
                    <DateTimePicker
                      value={eventEnd}
                      onChange={(d) => setEventEnd(d ?? null)}
                      required
                      minDate={eventStart ?? undefined}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="location">สถานที่</Label>
                  <Input id="location" name="location" placeholder="ออฟฟิศ / ออนไลน์" />
                </div>
                <div className="space-y-1.5">
                  <Label>ผู้เข้าร่วม</Label>
                  <CalendarAttendeePicker value={attendees} onChange={setAttendees} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="description">รายละเอียด</Label>
                  <Textarea id="description" name="description" rows={3} />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
                  <Button type="submit">สร้าง</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {error && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardContent className="p-4 text-sm text-red-600 dark:text-red-300">{error}</CardContent>
        </Card>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1"><Pin className="size-3 text-muted-foreground" /> งาน</span>
        <span className="flex items-center gap-1"><Target className="size-3 text-sky-600 dark:text-sky-300" /> เป้าหมาย</span>
        <span className="flex items-center gap-1"><Cake className="size-3 text-pink-600 dark:text-pink-300" /> วันเกิด · <PartyPopper className="size-3 text-amber-600 dark:text-amber-300" /> ครบรอบงาน</span>
        <span className="flex items-center gap-1 text-pink-600 dark:text-pink-300/70">วันหยุด</span>
        <span className="flex items-center gap-1 text-red-600 dark:text-red-300/70">เสาร์-อาทิตย์</span>
        <span className="flex items-center gap-1"><span className="text-emerald-600 dark:text-emerald-400">●</span> เช็คอินครบ</span>
        <span className="flex items-center gap-1"><span className="text-red-500/50">○</span> ไม่ได้เช็คอิน</span>
      </div>

      {view === "month" && (
        <div className="overflow-hidden rounded-xl border border-tint/10 bg-tint/[0.02]">
          <div className="grid grid-cols-7 border-b border-tint/5 bg-tint/[0.02]">
            {DAY_LABELS.map((d) => (
              <div
                key={d}
                className="border-r border-tint/5 px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground last:border-r-0"
              >
                {d}
              </div>
            ))}
          </div>

          {events === null ? (
            <div className="grid grid-cols-7">
              {[...Array(42)].map((_, i) => (
                <Skeleton key={i} className="m-0 aspect-[1/1.1] rounded-none border-b border-r border-tint/5" />
              ))}
            </div>
          ) : (
            <div className="grid auto-rows-[minmax(110px,_1fr)] grid-cols-7">
              {days.map((d) => {
                const inMonth = isSameMonth(d, anchor);
                const today = isToday(d);
                const weekend = isWeekend(d);
                const past = isBefore(d, new Date()) && !today;
                const evs = dayEvents(d);
                const hols = dayHolidays(d);
                const lvs = dayLeaves(d);
                const tks = dayTasks(d);
                const gls = dayGoals(d);
                const ci = dayCheckin(d);
                const prs = dayPersonal(d);
                const crm = dayCrm(d);
                const totalChips = hols.length + prs.length + gls.length + lvs.length + tks.length + evs.length + crm.length;
                const isHoliday = hols.length > 0;
                return (
                  <button
                    key={d.toISOString()}
                    onClick={() => setSelectedDay(d)}
                    className={cn(
                      "group flex flex-col gap-1 border-b border-r border-tint/5 p-1.5 text-left transition-colors hover:bg-tint/[0.04]",
                      !inMonth && "opacity-40",
                      weekend && !today && !isHoliday && "bg-red-500/[0.04]",
                      today && "bg-amber-500/[0.04]",
                      isHoliday && !today && "bg-pink-500/[0.05]",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "flex size-6 items-center justify-center rounded-full text-xs tabular-nums",
                          today ? "bg-amber-400 font-bold text-muted-foreground/50"
                          : isHoliday ? "font-semibold text-pink-600 dark:text-pink-300"
                          : weekend ? "font-medium text-red-600 dark:text-red-300/80"
                          : inMonth ? "text-muted-foreground"
                          : "text-muted-foreground",
                        )}
                      >
                        {format(d, "d")}
                      </span>
                      <div className="flex items-center gap-1">
                        {/* Check-in indicator (past or today) */}
                        {(past || today) && inMonth && !weekend && !isHoliday && (
                          <span
                            title={
                              ci?.morning && ci?.evening ? "เช็คอินครบ"
                              : ci?.morning ? "เช็คอินเช้า"
                              : ci?.evening ? "เช็คอินเย็น"
                              : "ไม่ได้เช็คอิน"
                            }
                            className={cn(
                              "flex items-center gap-0.5 text-[9px]",
                            )}
                          >
                            {ci?.morning && ci?.evening ? <Star className="size-2.5 fill-emerald-400 text-emerald-600 dark:text-emerald-400" />
                              : ci?.morning ? <span className="text-emerald-600 dark:text-emerald-400">●</span>
                              : ci?.evening ? <span className="text-sky-600 dark:text-sky-400">●</span>
                              : past ? <span className="text-red-500/50">○</span>
                              : null}
                          </span>
                        )}
                        {totalChips > 0 && !today && <span className="text-[9px] text-muted-foreground">{totalChips}</span>}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col gap-0.5 overflow-hidden">
                      {weekend && !isHoliday && tks.length === 0 && gls.length === 0 && evs.length === 0 && (
                        <span className="px-1 text-[9px] text-red-600 dark:text-red-300/60">วันหยุด</span>
                      )}
                      {hols.slice(0, 1).map((h) => <HolidayChip key={h.id} holiday={h} />)}
                      {prs.slice(0, 1).map((p, i) => <PersonalChip key={`${p.kind}-${i}`} personal={p} />)}
                      {gls.slice(0, Math.max(0, 2 - hols.length - prs.length)).map((g) => <GoalChip key={g.id} goal={g} />)}
                      {tks.slice(0, Math.max(0, 2 - hols.length - prs.length - gls.length)).map((t) => <TaskChip key={t.id} task={t} isDue={isDueDay(t, d)} />)}
                      {crm.slice(0, Math.max(0, 2 - hols.length - prs.length - gls.length - tks.length)).map((a) => <CrmChip key={a.id} act={a} />)}
                      {lvs.slice(0, 1).map((l) => <LeaveChip key={l.id} leave={l} />)}
                      {evs.slice(0, Math.max(0, 3 - hols.length - prs.length - gls.length - tks.length - lvs.length)).map((e) => <EventChip key={e.id} event={e} />)}
                      {totalChips > 3 && (
                        <span className="px-1 text-[10px] text-muted-foreground">+{totalChips - 3} อื่นๆ</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {view === "list" && (
        <div className="space-y-6">
          {events === null && <Skeleton className="h-40 rounded-xl" />}
          {events && events.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
              <CalendarDays className="size-10 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">ไม่มี event ในเดือนนี้</p>
            </div>
          )}
          {events && events.length > 0 && (
            <>
              {Array.from(
                events
                  .filter((e) => isSameMonth(new Date(e.start), anchor))
                  .reduce((m, e) => {
                    const key = format(new Date(e.start), "yyyy-MM-dd");
                    if (!m.has(key)) m.set(key, [] as GCalEvent[]);
                    m.get(key)!.push(e);
                    return m;
                  }, new Map<string, GCalEvent[]>())
                  .entries(),
              ).map(([date, items]) => (
                <section key={date}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {format(new Date(date), "EEEE d MMM", { locale: th })}
                  </h3>
                  <div className="space-y-2">
                    {items.map((e) => <EventRow key={e.id} event={e} onDelete={() => removeEvent(e.id, e.title)} />)}
                  </div>
                </section>
              ))}
            </>
          )}
        </div>
      )}

      <Dialog open={!!selectedDay} onOpenChange={(v) => !v && setSelectedDay(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-md max-h-[85vh] overflow-y-auto">
          {selectedDay && (
            <>
              <DialogHeader>
                <DialogTitle>{format(selectedDay, "EEEE d MMM yyyy", { locale: th })}</DialogTitle>
              </DialogHeader>
              <div className="space-y-2">
                {/* Check-in status (past days only) */}
                {isBefore(selectedDay, new Date()) && !isWeekend(selectedDay) && (
                  (() => {
                    const ci = dayCheckin(selectedDay);
                    return (
                      <div className="flex items-center gap-2 rounded-lg border border-tint/10 bg-tint/[0.02] p-3 text-sm">
                        <span className="text-xs uppercase tracking-wider text-muted-foreground">Check-in:</span>
                        <span className="flex items-center gap-1.5">
                          {ci?.morning ? <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><Sunrise className="size-3.5" /> เช้า <Check className="size-3" /></span> : <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400/70"><Sunrise className="size-3.5" /> เช้า <X className="size-3" /></span>}
                        </span>
                        <span className="flex items-center gap-1.5">
                          {ci?.evening ? <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400"><Moon className="size-3.5" /> เย็น <Check className="size-3" /></span> : <span className="inline-flex items-center gap-1 text-muted-foreground"><Moon className="size-3.5" /> เย็น <X className="size-3" /></span>}
                        </span>
                        {ci?.mood && <span className="ml-auto text-xs text-amber-600 dark:text-amber-300">Mood {ci.mood}/5</span>}
                      </div>
                    );
                  })()
                )}
                {dayPersonal(selectedDay).map((p, i) => (
                  <div key={`${p.kind}-${i}`} className={cn(
                    "rounded-lg border p-3",
                    p.kind === "birthday" ? "border-pink-500/30 bg-pink-500/10" : "border-emerald-500/30 bg-emerald-500/10",
                  )}>
                    <div className="flex items-center gap-2">
                      {p.kind === "birthday" ? <Cake className="size-5 text-pink-600 dark:text-pink-300" /> : <PartyPopper className="size-5 text-emerald-600 dark:text-emerald-300" />}
                      <span className="font-medium">
                        {p.kind === "birthday" ? "วันเกิดคุณ" : `ครบรอบการทำงาน ${p.years} ปี`}
                      </span>
                    </div>
                  </div>
                ))}
                {dayHolidays(selectedDay).map((h) => (
                  <div key={h.id} className="rounded-lg border border-pink-500/30 bg-pink-500/10 p-3">
                    <div className="flex items-center gap-2">
                      {h.emoji ? <span className="text-xl">{h.emoji}</span> : <PartyPopper className="size-5 text-pink-600 dark:text-pink-300" />}
                      <span className="font-medium text-pink-700 dark:text-pink-100">{h.name}</span>
                      <Badge variant="outline" className="ml-auto border-pink-500/40 bg-pink-500/20 text-[10px] text-pink-700 dark:text-pink-200">
                        วันหยุด
                      </Badge>
                    </div>
                  </div>
                ))}
                {dayGoals(selectedDay).map((g) => {
                  const scopeLabel = g.scope === "WEEKLY" ? "สัปดาห์" : g.scope === "MONTHLY" ? "เดือน" : "ไตรมาส";
                  return (
                    <div key={g.id} className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-3">
                      <div className="flex items-center gap-2">
                        <Target className="size-5 text-violet-600 dark:text-violet-300" />
                        <span className="flex-1 font-medium text-violet-700 dark:text-violet-100">{g.title}</span>
                        <span className="font-mono text-xs text-muted-foreground">{g.progress}%</span>
                        <Badge variant="outline" className={cn(
                          "text-[10px]",
                          g.status === "ACHIEVED" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                          : "border-violet-500/40 bg-violet-500/20 text-violet-700 dark:text-violet-200",
                        )}>
                          ครบกำหนด{scopeLabel}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
                {dayTasks(selectedDay).map((t) => (
                  <Link key={t.id} href={taskHref(t.id, t.project?.slug)} className="block rounded-lg border border-tint/10 bg-tint/[0.02] p-3 transition hover:bg-tint/[0.04]">
                    <div className="flex items-center gap-2">
                      {isDueDay(t, selectedDay) ? <Pin className="size-4 text-sky-600 dark:text-sky-300" /> : <span className="size-1.5 shrink-0 rounded-full bg-zinc-500" />}
                      <span className={cn(
                        "flex-1 font-medium",
                        t.status === "DONE" && "line-through text-muted-foreground",
                      )}>{t.title}</span>
                      <Badge variant="outline" className={cn("text-[10px]", isDueDay(t, selectedDay) ? "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300" : "border-tint/10 bg-tint/5 text-muted-foreground")}>
                        {isDueDay(t, selectedDay) ? "ส่งวันนี้" : "กำลังทำ"}
                      </Badge>
                      <Badge variant="outline" className={cn(
                        "text-[10px]",
                        t.priority === "URGENT" ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300"
                        : t.priority === "HIGH" ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300"
                        : "border-tint/10 bg-tint/5 text-muted-foreground",
                      )}>{t.priority}</Badge>
                    </div>
                  </Link>
                ))}
                {dayCrm(selectedDay).map((a) => (
                  <Link key={a.id} href={a.dealId ? `/crm/deals/${a.dealId}` : a.customerId ? `/crm/customers/${a.customerId}` : "/crm/activities"} className="block rounded-lg border border-teal-500/20 bg-teal-500/[0.06] p-3 transition hover:bg-teal-500/10">
                    <div className="flex items-center gap-2">
                      <span className="size-1.5 shrink-0 rounded-full bg-teal-500" />
                      <span className={cn("flex-1 font-medium", a.done && "text-muted-foreground line-through")}>{a.subject}</span>
                      <Badge variant="outline" className="border-teal-500/40 bg-teal-500/10 text-[10px] text-teal-700 dark:text-teal-200">CRM</Badge>
                    </div>
                  </Link>
                ))}
                {dayLeaves(selectedDay).map((l) => (
                  <LeaveDetailRow key={l.id} leave={l} canViewDetails={canViewLeaveDetails} />
                ))}
                {dayEvents(selectedDay).map((e) => <EventRow key={e.id} event={e} onDelete={() => removeEvent(e.id, e.title)} />)}
                {dayHolidays(selectedDay).length + dayLeaves(selectedDay).length + dayEvents(selectedDay).length + dayTasks(selectedDay).length + dayGoals(selectedDay).length + dayPersonal(selectedDay).length + dayCrm(selectedDay).length === 0 && (
                  <p className="flex items-center justify-center gap-1.5 py-6 text-center text-sm text-muted-foreground">
                    {isWeekend(selectedDay) ? <><Umbrella className="size-4" /> วันหยุดเสาร์-อาทิตย์</> : "ไม่มีอะไรในวันนี้"}
                  </p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

