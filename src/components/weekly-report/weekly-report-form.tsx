"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { WeeklyReport } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { saveWeeklyReport } from "@/lib/actions/weekly-report";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { startOfWeek, endOfWeek, format } from "date-fns";
import { th } from "date-fns/locale";

export function WeeklyReportForm({ initial }: { initial: WeeklyReport | null }) {
  const [highlights, setHighlights] = useState(initial?.highlights ?? "");
  const [blockers, setBlockers] = useState(initial?.blockers ?? "");
  const [pending, start] = useTransition();
  const router = useRouter();

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });

  const statusColor =
    initial?.status === "APPROVED" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
    : initial?.status === "SUBMITTED" ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300"
    : "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground";

  // Compare current form values against the originally-loaded record.
  // "Update" button is only meaningful when the user actually changed something.
  const originalHighlights = (initial?.highlights ?? "").trim();
  const originalBlockers = (initial?.blockers ?? "").trim();
  const currentHighlights = highlights.trim();
  const currentBlockers = blockers.trim();
  const isDirty =
    currentHighlights !== originalHighlights || currentBlockers !== originalBlockers;
  const canSubmit = currentHighlights.length > 0 && (!initial || isDirty);

  const submit = () => {
    if (!canSubmit) return;
    start(async () => {
      try {
        await saveWeeklyReport({
          highlights: currentHighlights,
          blockers: currentBlockers || null,
        });
        toast.success(initial ? "อัพเดท Weekly Report แล้ว" : "ส่ง Weekly Report แล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
      <CardContent className="space-y-4 p-5">
        <h2 className="text-base font-semibold">
          สัปดาห์ {format(weekStart, "d", { locale: th })} - {format(weekEnd, "d MMM yyyy", { locale: th })}
        </h2>

        <div className="space-y-1.5">
          <Label htmlFor="highlights">Highlights · สิ่งที่สำเร็จ *</Label>
          <Textarea
            id="highlights"
            value={highlights}
            onChange={(e) => setHighlights(e.target.value)}
            rows={5}
            placeholder="- ส่ง feature X&#10;- ปิด PR 5 รายการ&#10;- เข้าร่วม sprint planning"
            maxLength={4000}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="blockers">Blockers · ปัญหาที่ติด</Label>
          <Textarea
            id="blockers"
            value={blockers}
            onChange={(e) => setBlockers(e.target.value)}
            rows={3}
            placeholder="- รอ design spec&#10;- เจอ bug ใน lib"
            maxLength={2000}
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={submit}
            disabled={pending || !canSubmit}
            className="w-full sm:w-auto"
          >
            {pending
              ? "กำลังส่ง..."
              : initial && !isDirty
                ? "ไม่มีการแก้ไข"
                : initial
                  ? "อัพเดท"
                  : "ส่ง Weekly Report"}
          </Button>
          {initial && isDirty && (
            <span className="text-[11px] text-amber-600 dark:text-amber-300">● มีการแก้ไข</span>
          )}
          {initial && (
            <div className="ml-auto flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground">
                สัปดาห์ {format(weekStart, "d", { locale: th })} - {format(weekEnd, "d MMM yyyy", { locale: th })}
              </span>
              <Badge variant="outline" className={cn("text-[10px]", statusColor)}>{initial.status}</Badge>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
