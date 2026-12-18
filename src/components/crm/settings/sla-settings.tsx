"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { SupportPriority } from "@prisma/client";
import { Clock, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { SUPPORT_PRIORITY_ORDER, SUPPORT_PRIORITY_META } from "@/lib/crm/crm-meta";
import { upsertSlaPolicy } from "@/lib/actions/crm-settings";
import { cn } from "@/lib/utils";

export type SlaRow = {
  priority: SupportPriority;
  name: string;
  firstResponseMin: number;
  resolutionMin: number;
  isActive: boolean;
};

const DEFAULTS: Record<SupportPriority, { first: number; resolution: number }> = {
  LOW: { first: 480, resolution: 2880 },
  MEDIUM: { first: 240, resolution: 1440 },
  HIGH: { first: 60, resolution: 480 },
  URGENT: { first: 30, resolution: 240 },
};

function hourHint(min: number) {
  if (!min || min <= 0) return "";
  const h = min / 60;
  const txt = Number.isInteger(h) ? String(h) : h.toFixed(1);
  return `= ${txt} ชม.`;
}

type Draft = { name: string; first: string; resolution: string; isActive: boolean };

export function SlaSettings({ policies }: { policies: SlaRow[] }) {
  const byPriority = new Map(policies.map((p) => [p.priority, p]));

  const init: Record<string, Draft> = {};
  for (const pr of SUPPORT_PRIORITY_ORDER) {
    const existing = byPriority.get(pr);
    init[pr] = {
      name: existing?.name ?? SUPPORT_PRIORITY_META[pr].label,
      first: String(existing?.firstResponseMin ?? DEFAULTS[pr].first),
      resolution: String(existing?.resolutionMin ?? DEFAULTS[pr].resolution),
      isActive: existing?.isActive ?? true,
    };
  }

  const [drafts, setDrafts] = useState<Record<string, Draft>>(init);
  const router = useRouter();
  const [savingPriority, setSavingPriority] = useState<SupportPriority | null>(null);
  const [pending, start] = useTransition();

  const update = (pr: SupportPriority, patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [pr]: { ...d[pr], ...patch } }));

  const save = (pr: SupportPriority) => {
    const d = drafts[pr];
    const first = Number(d.first);
    const resolution = Number(d.resolution);
    if (!first || first < 1) {
      toast.error("กรอกเวลา First Response");
      return;
    }
    if (!resolution || resolution < 1) {
      toast.error("กรอกเวลา Resolution");
      return;
    }
    setSavingPriority(pr);
    start(async () => {
      try {
        await upsertSlaPolicy({
          priority: pr,
          name: d.name.trim() || SUPPORT_PRIORITY_META[pr].label,
          firstResponseMin: first,
          resolutionMin: resolution,
          isActive: d.isActive,
        });
        toast.success("บันทึก SLA แล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
      } finally {
        setSavingPriority(null);
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-5">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Clock className="size-4 text-muted-foreground" /> นโยบาย SLA ตามระดับความสำคัญ
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            เวลาเป้าหมาย (นาที) สำหรับการตอบกลับครั้งแรกและการแก้ไขเคสให้เสร็จ
          </p>
        </div>

        <div className="space-y-3">
          {SUPPORT_PRIORITY_ORDER.map((pr) => {
            const meta = SUPPORT_PRIORITY_META[pr];
            const d = drafts[pr];
            const isSaving = pending && savingPriority === pr;
            return (
              <div
                key={pr}
                className="flex flex-wrap items-end gap-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-3"
              >
                <div className="flex min-w-24 items-center gap-2">
                  <span className={cn("size-2.5 rounded-full", meta.dot)} />
                  <span className={cn("rounded-md border px-2 py-0.5 text-xs font-medium", meta.cls)}>{meta.label}</span>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">First Response (นาที)</Label>
                  <Input
                    value={d.first}
                    onChange={(e) => update(pr, { first: e.target.value.replace(/[^0-9]/g, "") })}
                    inputMode="numeric"
                    className="h-9 w-32"
                  />
                  <p className="text-[10px] text-muted-foreground">{hourHint(Number(d.first))}</p>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Resolution (นาที)</Label>
                  <Input
                    value={d.resolution}
                    onChange={(e) => update(pr, { resolution: e.target.value.replace(/[^0-9]/g, "") })}
                    inputMode="numeric"
                    className="h-9 w-32"
                  />
                  <p className="text-[10px] text-muted-foreground">{hourHint(Number(d.resolution))}</p>
                </div>

                <Button type="button" size="sm" onClick={() => save(pr)} disabled={pending} className="ml-auto">
                  <Save className="size-3.5" /> {isSaving ? "กำลังบันทึก..." : "บันทึก"}
                </Button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
