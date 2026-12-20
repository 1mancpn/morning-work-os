import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { format, addDays } from "date-fns";
import { th } from "date-fns/locale";
import type { WeeklyReport } from "@prisma/client";

const TONE: Record<string, string> = {
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  SUBMITTED: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300",
  DRAFT: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};

export function WeeklyReportHistory({ reports }: { reports: WeeklyReport[] }) {
  if (reports.length === 0) return null;
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-muted-foreground">ประวัติย้อนหลัง</h2>
      <div className="space-y-2">
        {reports.map((r) => {
          const end = addDays(r.weekStart, 6);
          return (
            <Card key={r.id} className="border-tint/10 bg-tint/[0.02]">
              <CardContent className="p-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-sm font-medium">
                    {format(r.weekStart, "d", { locale: th })} - {format(end, "d MMM yyyy", { locale: th })}
                  </span>
                  <Badge variant="outline" className={cn("ml-auto text-[10px]", TONE[r.status])}>{r.status}</Badge>
                </div>
                <div className="space-y-2 text-xs text-muted-foreground">
                  <div>
                    <span className="text-muted-foreground">Highlights:</span>
                    <p className="mt-0.5 whitespace-pre-line">{r.highlights}</p>
                  </div>
                  {r.blockers && (
                    <div>
                      <span className="text-muted-foreground">Blockers:</span>
                      <p className="mt-0.5 whitespace-pre-line">{r.blockers}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
