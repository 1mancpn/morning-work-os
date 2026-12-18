"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, RefreshCw } from "lucide-react";
import { generateInternNarrative } from "@/lib/actions/intern-ai";
import { toast } from "sonner";

export function AINarrative({ internshipId }: { internshipId: string }) {
  const [data, setData] = useState<{
    overview: string;
    strengths: string;
    recommendations: string;
  } | null>(null);
  const [pending, start] = useTransition();

  const generate = () => {
    start(async () => {
      try {
        const result = await generateInternNarrative({ internshipId });
        setData(result);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "AI ทำงานไม่ได้");
      }
    });
  };

  if (!data) {
    return (
      <div className="rounded-lg border border-dashed border-violet-500/20 bg-violet-500/[0.04] p-4 text-center">
        <Sparkles className="mx-auto size-6 text-violet-600 dark:text-violet-300" />
        <p className="mt-2 text-sm text-muted-foreground">
          ให้ AI วิเคราะห์ภาพรวมจาก logbook 14 ครั้งล่าสุด
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          ใช้ Claude Haiku — สรุปจุดเด่น/จุดอ่อน/คำแนะนำเป็นภาษามนุษย์
        </p>
        <Button
          onClick={generate}
          disabled={pending}
          size="sm"
          className="mt-3 gap-1.5 bg-violet-500/20 text-violet-700 dark:text-violet-100 hover:bg-violet-500/30"
        >
          <Sparkles className="size-4" />
          {pending ? "กำลังวิเคราะห์..." : "✨ ให้ AI สรุปให้"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-violet-500/20 bg-violet-500/[0.04] p-4">
      <div className="flex items-center justify-between">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-violet-700 dark:text-violet-200">
          <Sparkles className="size-4" /> AI Summary
        </h4>
        <button
          onClick={generate}
          disabled={pending}
          className="text-xs text-muted-foreground hover:text-muted-foreground"
        >
          <RefreshCw className={`inline size-3 ${pending ? "animate-spin" : ""}`} /> สร้างใหม่
        </button>
      </div>
      <div className="space-y-2 text-sm">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">ภาพรวม</div>
          <p className="text-foreground">{data.overview}</p>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">จุดเด่น</div>
          <p className="text-foreground">{data.strengths}</p>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400">คำแนะนำ</div>
          <p className="text-foreground">{data.recommendations}</p>
        </div>
      </div>
    </div>
  );
}
