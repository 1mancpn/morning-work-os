import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText } from "lucide-react";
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

export function WeeklyReportList({ reports }: { reports: WeeklyReport[] }) {
  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-0">
        <div className="flex items-center justify-between border-b border-tint/10 px-4 py-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="size-4" /> Weekly Reports ({reports.length})
          </h3>
        </div>
        {reports.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">ยังไม่มี Weekly Report</p>
        ) : (
          <div className="divide-y divide-tint/5">
            {reports.map((r) => {
              const end = addDays(r.weekStart, 6);
              return (
                <div key={r.id} className="px-4 py-3">
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="text-sm font-medium">
                      {format(r.weekStart, "d", { locale: th })} – {format(end, "d MMM yyyy", { locale: th })}
                    </span>
                    <Badge variant="outline" className={cn("ml-auto text-[10px]", TONE[r.status])}>
                      {r.status}
                    </Badge>
                  </div>
                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    <div>
                      <span className="text-muted-foreground">Highlights:</span>
                      <p className="mt-0.5 line-clamp-3 whitespace-pre-line">{r.highlights}</p>
                    </div>
                    {r.blockers && (
                      <div>
                        <span className="text-muted-foreground">Blockers:</span>
                        <p className="mt-0.5 line-clamp-2 whitespace-pre-line">{r.blockers}</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
