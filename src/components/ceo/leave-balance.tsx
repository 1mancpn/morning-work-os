import { Card, CardContent } from "@/components/ui/card";
import { Plane } from "lucide-react";

const TYPE_META: Record<string, { label: string; emoji: string; tone: string }> = {
  VACATION: { label: "พักผ่อน", emoji: "🏖️", tone: "text-sky-600 dark:text-sky-300" },
  SICK: { label: "ป่วย", emoji: "🤒", tone: "text-amber-600 dark:text-amber-300" },
  PERSONAL: { label: "กิจ", emoji: "📝", tone: "text-violet-600 dark:text-violet-300" },
};

export function LeaveBalance({
  byType,
  total,
}: {
  byType: { type: string; days: number }[];
  total: number;
}) {
  const year = new Date().getFullYear();
  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Plane className="size-4 text-violet-600 dark:text-violet-300" /> ลาปี {year}
          </h3>
          <span className="text-xs text-muted-foreground">รวม {total} วัน</span>
        </div>
        {byType.length === 0 ? (
          <p className="py-2 text-center text-xs text-muted-foreground">ยังไม่ได้ลาปีนี้</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {byType.map((l) => {
              const meta = TYPE_META[l.type] ?? TYPE_META.OTHER;
              return (
                <div
                  key={l.type}
                  className="flex items-center gap-2 rounded border border-tint/5 bg-tint/[0.02] px-2.5 py-2 text-xs"
                >
                  <span>{meta.emoji}</span>
                  <span className="flex-1 text-muted-foreground">{meta.label}</span>
                  <span className={`font-mono tabular-nums font-semibold ${meta.tone}`}>{l.days}</span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
