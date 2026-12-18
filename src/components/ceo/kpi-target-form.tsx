"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { saveKpiTarget, resetKpiTarget } from "@/lib/actions/kpi-targets";
import { toast } from "sonner";
import type { KpiTargetValues } from "@/lib/kpi";

const FIELDS: { key: keyof KpiTargetValues; label: string; suffix: string; hint: string }[] = [
  { key: "onTimeRate", label: "On-time rate", suffix: "%", hint: "เสร็จก่อน due" },
  { key: "cycleHours", label: "Cycle time", suffix: "ชม.", hint: "สร้าง → เสร็จ (ยิ่งน้อยยิ่งดี)" },
  { key: "throughputWeekly", label: "Throughput", suffix: "งาน/สัปดาห์", hint: "งานเสร็จต่อสัปดาห์" },
  { key: "goalsHitRate", label: "Goals hit rate", suffix: "%", hint: "เป้าหมายที่สำเร็จ" },
  { key: "checkinStreak", label: "Check-in streak", suffix: "/7 วัน", hint: "เช็คอินใน 1 สัปดาห์" },
  { key: "attendanceRate", label: "Attendance rate", suffix: "%", hint: "วันทำการที่เช็คอินเช้า" },
];

export function KpiTargetForm({
  userId,
  initial,
  hasOverride,
}: {
  userId: string | null;
  initial: KpiTargetValues;
  hasOverride: boolean;
}) {
  const [values, setValues] = useState<KpiTargetValues>(initial);
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = () => {
    start(async () => {
      try {
        await saveKpiTarget({ userId, ...values });
        toast.success("บันทึก target แล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const reset = () => {
    if (!userId) return;
    if (!confirm("ลบ override แล้วกลับไปใช้ค่า default?")) return;
    start(async () => {
      try {
        await resetKpiTarget(userId);
        toast.success("รีเซ็ตแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="space-y-4 p-6">
        {FIELDS.map((f) => (
          <div key={f.key} className="grid gap-1.5">
            <Label className="flex items-center justify-between">
              <span>{f.label}</span>
              <span className="text-xs font-normal text-muted-foreground">{f.hint}</span>
            </Label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: Number(e.target.value) }))}
                className="w-32"
              />
              <span className="text-sm text-muted-foreground">{f.suffix}</span>
            </div>
          </div>
        ))}

        <div className="flex items-center justify-between pt-2">
          <Button onClick={submit} disabled={pending}>
            {pending ? "กำลังบันทึก..." : "บันทึก"}
          </Button>
          {userId && hasOverride && (
            <Button variant="outline" onClick={reset} disabled={pending} className="border-red-500/30 text-red-600 dark:text-red-300 hover:bg-red-500/10">
              รีเซ็ตเป็น default
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
