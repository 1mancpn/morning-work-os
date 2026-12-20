import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { format, subDays, startOfDay } from "date-fns";
import { th } from "date-fns/locale";

type CheckinDay = {
  date: string;
  morning: boolean;
  evening: boolean;
};

export function AttendanceHeatmap({
  checkins,
  days = 30,
  holidays = [],
  leaves = [],
  memberSince = null,
}: {
  checkins: CheckinDay[];
  days?: number;
  holidays?: { date: Date; endDate: Date | null }[];
  leaves?: { startDate: Date; endDate: Date }[];
  memberSince?: Date | null;
}) {
  const now = new Date();
  const byDate = new Map(checkins.map((c) => [c.date, c]));
  const memberSinceKey = memberSince ? format(startOfDay(memberSince), "yyyy-MM-dd") : null;

  const cells: { date: Date; key: string }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = subDays(startOfDay(now), i);
    cells.push({ date: d, key: format(d, "yyyy-MM-dd") });
  }

  const isHoliday = (d: Date) =>
    holidays.some((h) => {
      const start = h.date.toISOString().slice(0, 10);
      const end = (h.endDate ?? h.date).toISOString().slice(0, 10);
      const k = format(d, "yyyy-MM-dd");
      return k >= start && k <= end;
    });

  const isLeave = (d: Date) =>
    leaves.some((l) => {
      const s = l.startDate.toISOString().slice(0, 10);
      const e = l.endDate.toISOString().slice(0, 10);
      const k = format(d, "yyyy-MM-dd");
      return k >= s && k <= e;
    });

  const hasPreMemberCell =
    memberSinceKey != null && cells.some((c) => c.key < memberSinceKey);

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Attendance {days} วัน</h3>
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-emerald-500/70" />ครบ</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-emerald-500/35" />เช้า</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-sky-500/35" />เย็น</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-red-500/30" />ขาด</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-pink-500/30" />หยุด</span>
            {hasPreMemberCell && (
              <span className="flex items-center gap-1">
                <span className="size-2 rounded-sm border border-tint/20 bg-tint/5" />
                ก่อนใช้ระบบ
              </span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-10 gap-1 sm:grid-cols-15">
          {cells.map(({ date, key }) => {
            const beforeJoin = memberSinceKey != null && key < memberSinceKey;
            const ci = byDate.get(key);
            const weekend = date.getDay() === 0 || date.getDay() === 6;
            const hol = isHoliday(date);
            const lve = isLeave(date);
            const offDay = weekend || hol || lve;
            const color = beforeJoin
              ? "border border-tint/10 bg-tint/[0.03]"
              : offDay
                ? "bg-pink-500/20"
                : ci?.morning && ci?.evening
                  ? "bg-emerald-500/70"
                  : ci?.morning
                    ? "bg-emerald-500/35"
                    : ci?.evening
                      ? "bg-sky-500/35"
                      : "bg-red-500/25";
            const tooltip = beforeJoin
              ? `${format(date, "d MMM", { locale: th })} — ยังไม่ได้เข้าใช้ระบบ`
              : `${format(date, "d MMM", { locale: th })} — ${
                  offDay
                    ? hol
                      ? "วันหยุดบริษัท"
                      : lve
                        ? "วันลา"
                        : "เสาร์/อาทิตย์"
                    : ci?.morning && ci?.evening
                      ? "เช็คอินครบ"
                      : ci?.morning
                        ? "เช้าเท่านั้น"
                        : ci?.evening
                          ? "เย็นเท่านั้น"
                          : "ไม่ได้เช็คอิน"
                }`;
            return (
              <div key={key} className={cn("group relative aspect-square rounded-sm transition hover:z-10 hover:ring-1 hover:ring-tint/40", color)}>
                <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-tint/10 bg-card/95 px-2 py-1 text-[10px] text-foreground opacity-0 shadow-xl backdrop-blur transition-opacity duration-150 group-hover:opacity-100">
                  {tooltip}
                  <span className="absolute left-1/2 top-full size-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-b border-r border-tint/10 bg-card/95" />
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
