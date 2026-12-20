"use client";

import { useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Star, Save } from "lucide-react";
import { upsertEvaluation } from "@/lib/actions/intern-evaluations";
import { EVALUATION_CATEGORIES } from "@/lib/internship/evaluation-categories";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const TYPE_LABEL: Record<string, string> = {
  MID_TERM: "🌗 Mid-term",
  FINAL: "🏁 Final",
  ADVISOR_VISIT: "🎓 อาจารย์เยี่ยม",
};

export function EvaluationDialog({
  internshipId,
  initial,
  trigger,
}: {
  internshipId: string;
  initial?: {
    id: string;
    type: string;
    scores: Record<string, number>;
    passed: boolean;
    strengths: string | null;
    improvements: string | null;
    overall: string | null;
  };
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [type, setType] = useState(initial?.type ?? "MID_TERM");
  const [scores, setScores] = useState<Record<string, number>>(
    initial?.scores ??
      Object.fromEntries(EVALUATION_CATEGORIES.map((c) => [c.key, 3])),
  );
  const [passed, setPassed] = useState<boolean | null>(initial?.passed ?? null);
  const [strengths, setStrengths] = useState(initial?.strengths ?? "");
  const [improvements, setImprovements] = useState(initial?.improvements ?? "");
  const [overall, setOverall] = useState(initial?.overall ?? "");

  const total = EVALUATION_CATEGORIES.reduce(
    (s, c) => s + (scores[c.key] ?? 0),
    0,
  );
  const max = EVALUATION_CATEGORIES.length * 5;
  const pct = Math.round((total / max) * 100);

  const submit = () => {
    if (passed === null) {
      toast.error("กรุณาเลือกผ่าน / ไม่ผ่าน");
      return;
    }
    start(async () => {
      try {
        await upsertEvaluation({
          id: initial?.id,
          internshipId,
          type,
          scores,
          passed,
          strengths,
          improvements,
          overall,
        });
        toast.success(initial ? "อัปเดตการประเมินแล้ว" : "บันทึกการประเมินแล้ว");
        setOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" className="gap-1.5">
            <Plus className="size-4" /> ประเมินผล
          </Button>
        )}
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {initial ? "แก้ไขผลการประเมิน" : "บันทึกผลการประเมินนักศึกษา"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Type + Total */}
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-1.5">
              <Label>ประเภทการประเมิน</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MID_TERM">{TYPE_LABEL.MID_TERM}</SelectItem>
                  <SelectItem value="FINAL">{TYPE_LABEL.FINAL}</SelectItem>
                  <SelectItem value="ADVISOR_VISIT">{TYPE_LABEL.ADVISOR_VISIT}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                คะแนนรวม
              </div>
              <div className="text-3xl font-bold">
                {total}
                <span className="text-base text-muted-foreground">/{max}</span>
              </div>
              <div className="text-xs text-muted-foreground">{pct}%</div>
            </div>
          </div>

          {/* Score sliders */}
          <div className="space-y-3 rounded-lg border border-tint/10 bg-tint/[0.02] p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              คะแนนรายหมวด (1-5)
            </div>
            {EVALUATION_CATEGORIES.map((c) => (
              <ScoreRow
                key={c.key}
                label={c.label}
                value={scores[c.key] ?? 3}
                onChange={(v) => setScores((p) => ({ ...p, [c.key]: v }))}
              />
            ))}
          </div>

          {/* Pass / Fail */}
          <div className="space-y-1.5">
            <Label>ผลการประเมิน</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPassed(true)}
                className={cn(
                  "rounded-lg border p-3 text-center transition-all",
                  passed === true
                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-100"
                    : "border-tint/10 bg-tint/[0.02] text-muted-foreground hover:border-emerald-500/30",
                )}
              >
                <div className="text-2xl">✅</div>
                <div className="mt-1 text-sm font-medium">ผ่าน</div>
              </button>
              <button
                type="button"
                onClick={() => setPassed(false)}
                className={cn(
                  "rounded-lg border p-3 text-center transition-all",
                  passed === false
                    ? "border-red-500/60 bg-red-500/15 text-red-700 dark:text-red-100"
                    : "border-tint/10 bg-tint/[0.02] text-muted-foreground hover:border-red-500/30",
                )}
              >
                <div className="text-2xl">❌</div>
                <div className="mt-1 text-sm font-medium">ไม่ผ่าน</div>
              </button>
            </div>
          </div>

          {/* Comments */}
          <div className="space-y-1.5">
            <Label htmlFor="strengths">จุดเด่น / สิ่งที่ทำได้ดี</Label>
            <Textarea
              id="strengths"
              rows={3}
              value={strengths}
              onChange={(e) => setStrengths(e.target.value)}
              placeholder="เช่น เรียนรู้เร็ว ตั้งใจฟัง พร้อมรับ feedback..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="improvements">สิ่งที่ควรปรับปรุง</Label>
            <Textarea
              id="improvements"
              rows={3}
              value={improvements}
              onChange={(e) => setImprovements(e.target.value)}
              placeholder="เช่น ควรกล้าถามเมื่อติด, ฝึกการสื่อสารใน meeting..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="overall">ความเห็นโดยรวม</Label>
            <Textarea
              id="overall"
              rows={3}
              value={overall}
              onChange={(e) => setOverall(e.target.value)}
              placeholder="สรุปภาพรวม / คำแนะนำ / ความเหมาะสมในการรับเข้าทำงาน"
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            ยกเลิก
          </Button>
          <Button onClick={submit} disabled={pending} className="gap-1.5">
            <Save className="size-4" />
            {pending ? "กำลังบันทึก..." : initial ? "อัปเดต" : "บันทึก"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ScoreRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex-1 text-sm">{label}</span>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={cn(
              "transition-all",
              n <= value ? "scale-110" : "opacity-30 hover:opacity-60",
            )}
            title={`${n} / 5`}
          >
            <Star
              className={cn(
                "size-5",
                n <= value ? "fill-amber-400 text-amber-600 dark:text-amber-400" : "text-muted-foreground",
              )}
            />
          </button>
        ))}
      </div>
      <span className="w-8 text-right font-mono text-sm tabular-nums text-muted-foreground">
        {value}/5
      </span>
    </div>
  );
}
