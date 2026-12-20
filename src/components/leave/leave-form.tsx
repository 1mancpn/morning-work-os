"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/common/date-picker";
import { submitLeave } from "@/lib/actions/leaves";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "VACATION", label: "ลาพักผ่อน", emoji: "🏖️" },
  { value: "SICK", label: "ลาป่วย", emoji: "🤒" },
  { value: "PERSONAL", label: "ลากิจ", emoji: "📝" },
] as const;

export function LeaveForm() {
  const [type, setType] = useState<(typeof TYPES)[number]["value"]>("VACATION");
  const [halfDay, setHalfDay] = useState(false);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [pending, start] = useTransition();

  const selected = TYPES.find((t) => t.value === type)!;

  const onSubmit = (fd: FormData) => {
    if (!startDate) {
      toast.error("กรุณาเลือกวันที่เริ่ม");
      return;
    }
    const sd = format(startDate, "yyyy-MM-dd");
    const ed = format(endDate ?? startDate, "yyyy-MM-dd");
    start(async () => {
      try {
        await submitLeave({
          type,
          startDate: sd,
          endDate: ed,
          halfDay,
          reason: fd.get("reason"),
          emoji: selected.emoji,
        });
        toast.success("ส่งคำขอแล้ว — รอการอนุมัติ");
        setStartDate(null);
        setEndDate(null);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
      <CardHeader>
        <CardTitle className="text-base">คำขอลาใหม่</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>ประเภทการลา</Label>
            <div className="grid grid-cols-3 gap-2">
              {TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setType(t.value)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl border p-3 transition",
                    type === t.value
                      ? "border-amber-500/50 bg-amber-500/10 scale-[1.02]"
                      : "border-tint/10 bg-tint/[0.02] hover:border-tint/20",
                  )}
                >
                  <span className="text-2xl">{t.emoji}</span>
                  <span className="text-xs">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>วันเริ่ม <span className="text-red-600 dark:text-red-400">*</span></Label>
              <DatePicker
                value={startDate}
                onChange={(d) => {
                  const next = d ?? null;
                  setStartDate(next);
                  // If an end date is already chosen but now before the new
                  // start, clear it to force re-pick (avoids silently accepting
                  // end < start).
                  if (next && endDate && endDate < next) setEndDate(null);
                }}
                placeholder="เลือกวันเริ่ม"
              />
            </div>
            <div className="space-y-1.5">
              <Label>วันสิ้นสุด</Label>
              <DatePicker
                value={endDate}
                onChange={(d) => setEndDate(d ?? null)}
                placeholder={startDate ? "วันเดียวกัน หรือเลือก" : "เลือกวันเริ่มก่อน"}
                disabled={!startDate}
                minDate={startDate ?? undefined}
              />
              {startDate && endDate && endDate < startDate && (
                <p className="text-[11px] text-red-600 dark:text-red-400">
                  วันสิ้นสุดต้องไม่ก่อนวันเริ่ม
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox id="halfDay" checked={halfDay} onCheckedChange={(v) => setHalfDay(!!v)} />
            <Label htmlFor="halfDay" className="cursor-pointer text-sm">ครึ่งวัน</Label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reason">เหตุผล <span className="text-red-600 dark:text-red-400">*</span></Label>
            <Textarea
              id="reason"
              name="reason"
              rows={3}
              required
              minLength={1}
              maxLength={500}
              placeholder="ไปต่างจังหวัด / ตรวจสุขภาพ / ฯลฯ"
            />
          </div>

          <Button type="submit" size="lg" disabled={pending || !startDate}>
            {pending ? "กำลังส่ง..." : "ส่งคำขอ"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
