"use client";

import { useState } from "react";
import type { WeeklyReport } from "@prisma/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { History } from "lucide-react";
import { WeeklyReportHistory } from "@/components/weekly-report/weekly-report-history";

export function WeeklyReportHistoryModal({ reports }: { reports: WeeklyReport[] }) {
  const [open, setOpen] = useState(false);
  if (!reports.length) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex items-center gap-1 text-xs text-muted-foreground transition hover:text-foreground">
          <History className="size-3.5" /> ดูประวัติ Weekly Report
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle className="text-sm">ประวัติ Weekly Report</DialogTitle></DialogHeader>
        <WeeklyReportHistory reports={reports} />
      </DialogContent>
    </Dialog>
  );
}
