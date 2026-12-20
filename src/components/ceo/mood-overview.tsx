import { Card, CardContent } from "@/components/ui/card";
import { Smile } from "lucide-react";
import { cn } from "@/lib/utils";

const MOOD_EMOJI: Record<number, string> = {
  1: "😞",
  2: "😕",
  3: "😐",
  4: "🙂",
  5: "😄",
};

const MOOD_LABEL: Record<number, string> = {
  1: "แย่",
  2: "ไม่ค่อยดี",
  3: "ปกติ",
  4: "ดี",
  5: "ดีมาก",
};

function moodTone(avg: number | null) {
  if (avg == null) return "text-muted-foreground";
  if (avg >= 4) return "text-emerald-600 dark:text-emerald-300";
  if (avg >= 3) return "text-sky-600 dark:text-sky-300";
  if (avg >= 2) return "text-amber-600 dark:text-amber-300";
  return "text-red-600 dark:text-red-300";
}

export function MoodOverview({
  avg,
  count,
  trend,
  distribution,
}: {
  avg: number | null;
  count: number;
  trend: { date: string; mood: number | null }[];
  distribution: { level: number; count: number }[];
}) {
  const maxCount = Math.max(1, ...distribution.map((d) => d.count));
  const maxTrend = 5;

  return (
    <Card className="border-tint/10 bg-gradient-to-br from-sky-500/[0.05] via-tint/[0.02] to-transparent">
      <CardContent className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Smile className="size-4 text-sky-600 dark:text-sky-300" /> Mood 30 วัน
          </h3>
          <div className="text-right">
            <div className={cn("flex items-baseline gap-1 text-2xl font-semibold tabular-nums", moodTone(avg))}>
              {avg != null ? avg.toFixed(1) : "—"}
              <span className="text-xs text-muted-foreground">/5</span>
            </div>
            <div className="text-[10px] text-muted-foreground">{count} เช็คอิน</div>
          </div>
        </div>

        {/* Trend line — sparkline bars */}
        <div className="mb-3">
          <div className="flex h-16 items-end gap-0.5">
            {trend.map((d, i) => {
              const h = d.mood != null ? (d.mood / maxTrend) * 100 : 0;
              const tone =
                d.mood == null ? "bg-tint/5"
                : d.mood >= 4 ? "bg-emerald-500/70"
                : d.mood >= 3 ? "bg-sky-500/60"
                : d.mood >= 2 ? "bg-amber-500/60"
                : "bg-red-500/60";
              return (
                <div
                  key={i}
                  className={cn("min-w-0 flex-1 rounded-sm", tone)}
                  style={{ height: `${Math.max(6, h)}%` }}
                  title={`${d.date}: ${d.mood ?? "ไม่มีข้อมูล"}`}
                />
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-[9px] text-muted-foreground">
            <span>{trend[0]?.date}</span>
            <span>วันนี้</span>
          </div>
        </div>

        {/* Distribution */}
        <div className="space-y-1 border-t border-tint/5 pt-3">
          {distribution.slice().reverse().map((d) => (
            <div key={d.level} className="flex items-center gap-2 text-xs">
              <span className="w-5 text-center">{MOOD_EMOJI[d.level]}</span>
              <span className="w-14 text-muted-foreground">{MOOD_LABEL[d.level]}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-tint/5">
                <div
                  className={cn(
                    "h-full rounded-full",
                    d.level >= 4 ? "bg-emerald-500/70"
                    : d.level >= 3 ? "bg-sky-500/60"
                    : d.level >= 2 ? "bg-amber-500/60"
                    : "bg-red-500/60",
                  )}
                  style={{ width: `${(d.count / maxCount) * 100}%` }}
                />
              </div>
              <span className="w-6 text-right font-mono tabular-nums text-muted-foreground">{d.count}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
