"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays, Video, MapPin, ArrowRight } from "lucide-react";

type GCalEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  location?: string;
  meetLink?: string;
  allDay: boolean;
  htmlLink?: string;
};

type Holiday = {
  id: string;
  name: string;
  date: string;
  endDate: string | null;
  emoji: string | null;
};

type Leave = {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  emoji: string | null;
  user: { name: string | null; email: string };
};

export function TodayCalendar() {
  const [events, setEvents] = useState<GCalEvent[] | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [, start] = useTransition();

  const load = () => {
    start(async () => {
      const now = new Date();
      const end60 = new Date();
      end60.setDate(end60.getDate() + 60);
      end60.setHours(23, 59, 59, 999);

      const [evRes, ovRes] = await Promise.allSettled([
        fetch(`/api/calendar?from=${now.toISOString()}&to=${end60.toISOString()}`).then((r) => r.json().then((j) => ({ ok: r.ok, ...j }))),
        fetch(`/api/calendar/overlays?from=${now.toISOString()}&to=${end60.toISOString()}`).then((r) => r.json().then((j) => ({ ok: r.ok, ...j }))),
      ]);

      if (evRes.status === "fulfilled" && evRes.value.ok) {
        setEvents(
          (evRes.value.events ?? [])
            .filter((e: GCalEvent) => new Date(e.end) > now)
            .sort((a: GCalEvent, b: GCalEvent) => new Date(a.start).getTime() - new Date(b.start).getTime()),
        );
      } else {
        setEvents([]);
      }
      if (ovRes.status === "fulfilled" && ovRes.value.ok) {
        setHolidays(ovRes.value.holidays ?? []);
        setLeaves(ovRes.value.leaves ?? []);
      }
    });
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const bangkokKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(d); // yyyy-mm-dd
  const todayKey = bangkokKey(new Date());
  const startOfTomorrow = new Date();
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
  startOfTomorrow.setHours(0, 0, 0, 0);
  const tomorrowKey = bangkokKey(startOfTomorrow);

  const inRange = (dateStr: string, endStr: string) => {
    return todayKey >= dateStr.slice(0, 10) && todayKey <= endStr.slice(0, 10);
  };

  const todayHolidays = holidays.filter((h) => inRange(h.date, h.endDate ?? h.date));
  const todayLeaves = leaves.filter((l) => inRange(l.startDate, l.endDate));
  const todayEvents = (events ?? []).filter((e) => bangkokKey(new Date(e.start)) === todayKey);

  // Merge upcoming events + holidays into one chronological list (cap 8)
  type UpcomingItem =
    | { kind: "event"; sortKey: string; data: GCalEvent }
    | { kind: "holiday"; sortKey: string; data: Holiday };
  const upcomingItems: UpcomingItem[] = [
    ...(events ?? [])
      .filter((e) => bangkokKey(new Date(e.start)) >= tomorrowKey)
      .map<UpcomingItem>((e) => ({ kind: "event", sortKey: e.start, data: e })),
    ...holidays
      .filter((h) => h.date.slice(0, 10) >= tomorrowKey)
      .map<UpcomingItem>((h) => ({ kind: "holiday", sortKey: h.date, data: h })),
  ]
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .slice(0, 8);

  const todayTotal = todayHolidays.length + todayLeaves.length + todayEvents.length;
  const upcomingTotal = upcomingItems.length;

  return (
    <Card className="border-tint/10 bg-gradient-to-br from-sky-500/[0.04] via-tint/[0.02] to-transparent">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <CalendarDays className="size-4 text-sky-600 dark:text-sky-300" />
            <span className="bg-gradient-to-r from-foreground to-sky-500 bg-clip-text text-transparent dark:to-sky-200">
              ปฏิทิน
            </span>
          </span>
          <Link href="/calendar" className="text-xs text-muted-foreground hover:text-foreground">
            ดูทั้งหมด →
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {events === null && (
          <>
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </>
        )}

        {events !== null && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">วันนี้</h4>
                {todayTotal > 0 && <span className="text-[10px] text-muted-foreground">{todayTotal}</span>}
              </div>
              {todayHolidays.map((h) => <HolidayRow key={h.id} holiday={h} />)}
              {todayLeaves.map((l) => <LeaveRow key={l.id} leave={l} />)}
              {todayEvents.length === 0 && todayHolidays.length === 0 && todayLeaves.length === 0 ? (
                <p className="py-2 text-center text-xs text-muted-foreground">ไม่มีนัด — โฟกัสงานได้เต็มที่</p>
              ) : (
                todayEvents.slice(0, 5).map((e) => <EventRow key={e.id} event={e} />)
              )}
            </div>

            {upcomingTotal > 0 && (
              <div className="space-y-2 border-t border-tint/5 pt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    กำลังจะมาถึง
                  </h4>
                  <span className="text-[10px] text-muted-foreground">{upcomingTotal}</span>
                </div>
                {upcomingItems.map((item) =>
                  item.kind === "holiday"
                    ? <HolidayRow key={`h-${item.data.id}`} holiday={item.data} compact />
                    : <EventRow key={`e-${item.data.id}`} event={item.data} compact />,
                )}
              </div>
            )}

            {todayTotal === 0 && upcomingTotal === 0 && (
              <p className="py-2 text-center text-xs text-muted-foreground">ไม่มีนัด 7 วันข้างหน้า</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function HolidayRow({ holiday, compact = false }: { holiday: Holiday; compact?: boolean }) {
  const bangkokKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(d);
  const date = new Date(holiday.date);
  const endDate = holiday.endDate ? new Date(holiday.endDate) : date;
  const now = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const startKey = holiday.date.slice(0, 10);
  const endKey = (holiday.endDate ?? holiday.date).slice(0, 10);
  const todayKey = bangkokKey(now);
  const tomorrowKey = bangkokKey(tomorrow);
  const isToday = todayKey >= startKey && todayKey <= endKey;
  const isTomorrow = tomorrowKey >= startKey && tomorrowKey <= endKey;
  const multiDay = startKey !== endKey;
  const dateLabel = isToday
    ? "วันนี้"
    : isTomorrow
      ? "พรุ่งนี้"
      : multiDay
        ? `${date.toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" })} - ${endDate.toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" })}`
        : date.toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Bangkok" });

  if (compact) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-pink-500/20 bg-pink-500/[0.06] px-2.5 py-1.5 text-xs">
        <span className="text-sm leading-none">{holiday.emoji ?? "🎉"}</span>
        <span className="min-w-0 flex-1 truncate text-pink-700 dark:text-pink-100">{holiday.name}</span>
        <span className="shrink-0 font-mono text-[10px] text-pink-600 dark:text-pink-300/80">{dateLabel}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border border-pink-500/30 bg-pink-500/10 px-3 py-2.5">
      <div className="flex min-w-[56px] shrink-0 flex-col items-center rounded-md bg-tint/5 px-2 py-1 font-mono text-[11px]">
        <span className="font-semibold text-pink-600 dark:text-pink-300">{dateLabel}</span>
      </div>
      <span className="text-xl leading-none">{holiday.emoji ?? "🎉"}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium text-pink-700 dark:text-pink-100">{holiday.name}</span>
          <Badge variant="outline" className="shrink-0 border-pink-500/40 bg-pink-500/20 text-[10px] text-pink-700 dark:text-pink-200">
            วันหยุด
          </Badge>
        </div>
      </div>
    </div>
  );
}

function LeaveRow({ leave }: { leave: Leave }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-violet-500/30 bg-violet-500/5 px-3 py-2.5">
      <div className="flex min-w-[56px] shrink-0 flex-col items-center rounded-md bg-tint/5 px-2 py-1 font-mono text-[11px]">
        <span className="font-semibold text-violet-600 dark:text-violet-300">วันนี้</span>
      </div>
      <span className="text-xl leading-none">{leave.emoji ?? "📅"}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium text-violet-700 dark:text-violet-100">
            {leave.user.name ?? leave.user.email} ลา
          </span>
        </div>
      </div>
    </div>
  );
}

function EventRow({ event, compact = false }: { event: GCalEvent; compact?: boolean }) {
  const now = new Date();
  const start = new Date(event.start);
  const end = new Date(event.end);
  const inProgress = start <= now && now < end;
  const minsUntil = Math.floor((start.getTime() - now.getTime()) / 60000);
  const soon = minsUntil > 0 && minsUntil <= 30;

  const sameDay = start.toDateString() === now.toDateString();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow = start.toDateString() === tomorrow.toDateString();
  const dateLabel = sameDay
    ? null
    : isTomorrow
      ? "พรุ่งนี้"
      : start.toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short" });

  return (
    <Link
      href={event.htmlLink ?? "/calendar"}
      target={event.htmlLink ? "_blank" : undefined}
      className={`group flex items-center gap-3 rounded-lg border px-3 ${compact ? "py-2" : "py-2.5"} transition-colors ${
        inProgress
          ? "border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/15"
          : soon
            ? "border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10"
            : "border-tint/10 bg-tint/[0.02] hover:border-tint/20 hover:bg-tint/[0.04]"
      }`}
    >
      <div className="flex min-w-[56px] shrink-0 flex-col items-center rounded-md bg-tint/5 px-2 py-1 font-mono text-[11px]">
        {dateLabel && <span className="text-[9px] text-muted-foreground">{dateLabel}</span>}
        <span className={`font-semibold ${inProgress ? "text-emerald-600 dark:text-emerald-300" : soon ? "text-amber-600 dark:text-amber-300" : "text-foreground"}`}>
          {event.allDay ? "ทั้งวัน" : start.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}
        </span>
        {!event.allDay && !dateLabel && (
          <span className="text-muted-foreground">{end.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}</span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{event.title}</span>
          {inProgress && (
            <Badge variant="outline" className="shrink-0 border-emerald-500/40 bg-emerald-500/20 text-[10px] text-emerald-700 dark:text-emerald-200">
              กำลังประชุม
            </Badge>
          )}
          {soon && !inProgress && (
            <Badge variant="outline" className="shrink-0 border-amber-500/40 bg-amber-500/20 text-[10px] text-amber-700 dark:text-amber-200">
              อีก {minsUntil} นาที
            </Badge>
          )}
        </div>
        {!compact && (event.location || event.meetLink) && (
          <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
            {event.location && (
              <span className="flex items-center gap-1 truncate">
                <MapPin className="size-3" />
                {event.location}
              </span>
            )}
            {event.meetLink && (
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <Video className="size-3" /> Meet
              </span>
            )}
          </div>
        )}
      </div>

      {inProgress && event.meetLink ? (
        <a
          href={event.meetLink}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="ml-2 inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/30"
        >
          <Video className="size-3" /> เข้าร่วม
        </a>
      ) : (
        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-muted-foreground" />
      )}
    </Link>
  );
}
