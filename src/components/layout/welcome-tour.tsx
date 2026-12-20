"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { markTourSeen } from "@/lib/actions/tour";
import { ArrowLeft, ArrowRight, Sparkles, CheckCircle2, Target, FileText, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";

const SLIDES = [
  {
    icon: Sparkles,
    tint: "text-amber-600 dark:text-amber-300 bg-amber-500/10",
    title: "ยินดีต้อนรับสู่ Morning Standup 👋",
    body: (
      <div className="space-y-2 text-sm">
        <p>ระบบนี้ออกแบบมาเพื่อให้ทีมทำงาน <strong>โปร่งใส · ยืดหยุ่น · ด้วยตัวเอง</strong></p>
        <ul className="ml-5 list-disc space-y-1 text-muted-foreground marker:text-amber-600 dark:text-amber-400">
          <li>เช็คอินเช้า แทนการต้องเข้าออฟฟิศ</li>
          <li>KPI วัดจากผลงาน ไม่ใช่เวลาที่นั่ง</li>
          <li>LINE เตือนอัตโนมัติ ไม่ต้องจำเอง</li>
        </ul>
      </div>
    ),
  },
  {
    icon: CheckCircle2,
    tint: "text-emerald-600 dark:text-emerald-300 bg-emerald-500/10",
    title: "ทุกเช้า · เช็คอิน ☀️",
    body: (
      <div className="space-y-2 text-sm">
        <p>ใช้เวลา <strong>30 วินาที</strong> · เขียนแผนวันนี้ + mood</p>
        <ul className="ml-5 list-disc space-y-1 text-muted-foreground marker:text-emerald-600 dark:text-emerald-400">
          <li>ระบบนับเป็น Attendance KPI</li>
          <li>ทีมเห็นกัน — รู้ว่าใครโฟกัสอะไร</li>
          <li>ไม่เช็ค = ถูก LINE เตือน + KPI ตก</li>
        </ul>
        <p className="text-xs text-muted-foreground">เสาร์-อาทิตย์ / วันหยุด / วันลา ไม่ต้องเช็ค</p>
      </div>
    ),
  },
  {
    icon: Target,
    tint: "text-sky-600 dark:text-sky-300 bg-sky-500/10",
    title: "ทุกสัปดาห์ · เป้าหมาย + Weekly Report 🎯",
    body: (
      <div className="space-y-2 text-sm">
        <p>ตั้งเป้า 3-5 ข้อทุกจันทร์ · สรุปทุกศุกร์</p>
        <ul className="ml-5 list-disc space-y-1 text-muted-foreground marker:text-sky-600 dark:text-sky-400">
          <li>
            <strong>เป้าหมาย</strong> — วัด Goals hit rate ของคุณ
          </li>
          <li>
            <strong>Weekly Report</strong> — บอกทีม: ทำอะไร / ติดอะไร
          </li>
          <li>
            <strong>ผลงานของฉัน</strong> — ดู KPI + AI Coach
          </li>
        </ul>
      </div>
    ),
  },
  {
    icon: FileText,
    tint: "text-violet-600 dark:text-violet-300 bg-violet-500/10",
    title: "คู่มือเต็ม · /guide 📖",
    body: (
      <div className="space-y-2 text-sm">
        <p>อ่านคู่มือฉบับเต็ม — ทุก feature · ทำไม · ใช้ยังไง · จำเป็นแค่ไหน</p>
        <p className="text-muted-foreground">เข้าได้จากเมนู “วิธีใช้งาน” ล่างสุดของ sidebar ทุกเมื่อ</p>
        <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-200">
          💡 <strong>เริ่มเลย:</strong> ไปเช็คอินเช้า · เพิ่มงานวันนี้ · ตั้งเป้าหมายสัปดาห์
        </div>
      </div>
    ),
  },
] as const;

export function WelcomeTour({ shouldShow }: { shouldShow: boolean }) {
  const [open, setOpen] = useState(shouldShow);
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const router = useRouter();

  const slide = SLIDES[step];
  const Icon = slide.icon;
  const isLast = step === SLIDES.length - 1;

  const finish = () => {
    start(async () => {
      await markTourSeen();
      setOpen(false);
      router.refresh();
    });
  };

  const skip = () => {
    start(async () => {
      await markTourSeen();
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) skip(); }}>
      <DialogContent aria-describedby={undefined} className="max-w-md">
        <DialogHeader>
          <div className={cn("mb-2 inline-flex size-10 items-center justify-center rounded-lg", slide.tint)}>
            <Icon className="size-5" />
          </div>
          <DialogTitle className="text-xl">{slide.title}</DialogTitle>
        </DialogHeader>

        <div className="mt-2">{slide.body}</div>

        {/* Dots */}
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {SLIDES.map((_, i) => (
            <span
              key={i}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === step ? "w-6 bg-amber-400" : "w-1.5 bg-tint/20",
              )}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          {step > 0 ? (
            <Button variant="outline" size="sm" onClick={() => setStep(step - 1)} className="gap-1">
              <ArrowLeft className="size-4" /> ย้อนกลับ
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={skip} disabled={pending} className="text-muted-foreground">
              ข้าม
            </Button>
          )}

          {isLast ? (
            <div className="flex gap-2">
              <Link href="/guide">
                <Button variant="outline" size="sm" className="gap-1 border-tint/10 bg-tint/5">
                  <BookOpen className="size-4" /> ดูคู่มือเต็ม
                </Button>
              </Link>
              <Button size="sm" onClick={finish} disabled={pending} className="gap-1">
                เริ่มใช้งาน <Sparkles className="size-4" />
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => setStep(step + 1)} className="gap-1">
              ถัดไป <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
