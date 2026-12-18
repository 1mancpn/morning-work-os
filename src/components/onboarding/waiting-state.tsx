"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, MessageSquare, Mail, CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ApprovalWaiting({
  submittedAt,
  lineLinked,
  email,
}: {
  submittedAt: Date;
  lineLinked: boolean;
  email: string;
}) {
  const router = useRouter();
  const [elapsed, setElapsed] = useState(() => Date.now() - new Date(submittedAt).getTime());

  // Tick elapsed timer every 30s
  useEffect(() => {
    const i = setInterval(() => {
      setElapsed(Date.now() - new Date(submittedAt).getTime());
    }, 30_000);
    return () => clearInterval(i);
  }, [submittedAt]);

  // Auto-refresh every 30s to check if admin approved
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(t);
  }, [router]);

  const mins = Math.floor(elapsed / 60000);
  const elapsedLabel =
    mins < 1 ? "เพิ่งส่งเมื่อสักครู่" : mins < 60 ? `${mins} นาทีที่แล้ว` : `${Math.floor(mins / 60)} ชั่วโมงที่แล้ว`;

  return (
    <div className="space-y-6">
      {/* Hero waiting */}
      <Card className="relative overflow-hidden border-amber-500/20 bg-gradient-to-br from-amber-500/[0.06] via-tint/[0.02] to-transparent">
        <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-[radial-gradient(circle,_oklch(0.8_0.2_80_/_15%),_transparent_70%)]" />
        <CardContent className="relative p-8 text-center">
          <div className="mx-auto mb-4 inline-flex size-20 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10">
            <Clock className="size-10 text-amber-600 dark:text-amber-300" />
            <div className="absolute size-20 animate-ping rounded-full border border-amber-500/30" />
          </div>

          <h2 className="text-2xl font-semibold tracking-tight">กำลังรอการอนุมัติ</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            คำขอของคุณถูกส่งไปยัง Admin แล้ว · {elapsedLabel}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200">
              <Clock className="mr-1 size-3" /> รอการอนุมัติ
            </Badge>
            <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200">
              <CheckCircle2 className="mr-1 size-3" /> ข้อมูลครบถ้วน
            </Badge>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => router.refresh()}
            className="mt-6 gap-1.5 border-tint/10 bg-tint/5"
          >
            <RefreshCw className="size-3.5" /> ตรวจสอบสถานะ
          </Button>
        </CardContent>
      </Card>

      {/* What happens next */}
      <Card className="border-tint/10 bg-tint/[0.02]">
        <CardContent className="space-y-4 p-6">
          <h3 className="text-sm font-semibold text-muted-foreground">ขั้นตอนถัดไป</h3>

          <div className="space-y-3">
            <Step
              icon={MessageSquare}
              title="แจ้งเตือนทาง LINE"
              description={
                lineLinked
                  ? "เราส่งข้อความยืนยันการรับคำขอให้คุณใน LINE แล้ว"
                  : "คุณยังไม่ได้ผูก LINE — แจ้งเตือนจะส่งทางอีเมลแทน"
              }
              tone={lineLinked ? "text-emerald-600 dark:text-emerald-300" : "text-amber-600 dark:text-amber-300"}
              done={lineLinked}
            />
            <Step
              icon={Mail}
              title="อีเมล"
              description={`Admin อนุมัติแล้ว ระบบจะส่งอีเมลไปที่ ${email}`}
              tone="text-sky-600 dark:text-sky-300"
            />
            <Step
              icon={CheckCircle2}
              title="เข้าใช้งานระบบ"
              description="หน้านี้จะพาคุณเข้า Dashboard โดยอัตโนมัติเมื่ออนุมัติเสร็จ (เช็คทุก 30 วิ)"
              tone="text-violet-600 dark:text-violet-300"
            />
          </div>

          <div className="mt-2 rounded-md border border-tint/5 bg-tint/[0.03] p-3 text-xs text-muted-foreground">
            💡 คุณสามารถปิดหน้านี้ได้ — เราจะแจ้งเตือนเมื่ออนุมัติ
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Step({
  icon: Icon,
  title,
  description,
  tone,
  done = false,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  tone: string;
  done?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg border border-tint/10 bg-tint/5 ${tone}`}>
        {done ? <CheckCircle2 className="size-4" /> : <Icon className="size-4" />}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground">{title}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{description}</div>
      </div>
    </div>
  );
}
