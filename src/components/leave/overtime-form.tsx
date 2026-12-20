"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/common/date-picker";
import { submitOvertime } from "@/lib/actions/overtime";
import { toast } from "sonner";

const HOUR_PRESETS = [1, 2, 3, 4];

export function OvertimeForm() {
  const [date, setDate] = useState<Date | null>(null);
  const [hours, setHours] = useState<string>("");
  const [pending, start] = useTransition();

  const onSubmit = (fd: FormData) => {
    if (!date) { toast.error("กรุณาเลือกวันที่"); return; }
    const h = Number(hours);
    if (!h || h <= 0) { toast.error("กรุณาระบุจำนวนชั่วโมง"); return; }
    start(async () => {
      try {
        await submitOvertime({ date: format(date, "yyyy-MM-dd"), hours: h, reason: fd.get("reason") });
        toast.success("ส่งคำขอโอทีแล้ว — รอการอนุมัติ");
        setDate(null);
        setHours("");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
      <CardHeader>
        <CardTitle className="text-base">คำขอโอทีใหม่</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>วันที่ทำโอที <span className="text-red-600 dark:text-red-400">*</span></Label>
            <DatePicker value={date} onChange={(d) => setDate(d ?? null)} placeholder="เลือกวันที่" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hours">จำนวนชั่วโมง <span className="text-red-600 dark:text-red-400">*</span></Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input id="hours" type="number" step="0.5" min="0.5" max="24" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="เช่น 2" className="w-28" />
              <div className="flex gap-1">
                {HOUR_PRESETS.map((h) => (
                  <button key={h} type="button" onClick={() => setHours(String(h))}
                    className={`rounded-md border px-2.5 py-1 text-xs transition ${Number(hours) === h ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-200" : "border-tint/10 text-muted-foreground hover:border-tint/25"}`}>
                    {h} ชม.
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reason">เหตุผล / งานที่ทำ <span className="text-red-600 dark:text-red-400">*</span></Label>
            <Textarea id="reason" name="reason" rows={3} required minLength={1} maxLength={500} placeholder="งานที่ทำนอกเวลา / โปรเจกต์ / เหตุผล" />
          </div>

          <Button type="submit" size="lg" disabled={pending || !date}>
            {pending ? "กำลังส่ง..." : "ส่งคำขอโอที"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
