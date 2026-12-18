"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronUp, ChevronDown, Pencil, Trash2, Plus, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { COLOR_NAMES, colorDot } from "@/lib/crm/colors";
import { createStage, updateStage, deleteStage, reorderStages } from "@/lib/actions/crm-settings";
import { cn } from "@/lib/utils";

export type StageRow = {
  id: string;
  label: string;
  color: string;
  probability: number;
  dealCount: number;
};

export function StageSettings({ stages }: { stages: StageRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= stages.length) return;
    const ids = stages.map((s) => s.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    start(async () => {
      try {
        await reorderStages(ids);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "จัดลำดับไม่สำเร็จ");
      }
    });
  };

  const remove = (s: StageRow) => {
    if (!confirm(`ลบสเตจ “${s.label}”?${s.dealCount > 0 ? " (มีดีลอยู่ จะถูกซ่อนแทนการลบ)" : ""}`)) return;
    start(async () => {
      try {
        const res = await deleteStage(s.id);
        toast.success(res.hidden ? "ซ่อนสเตจแล้ว (มีดีลอยู่)" : "ลบสเตจแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">สเตจไปป์ไลน์การขาย</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">ลำดับและความน่าจะปิดของแต่ละขั้นการขาย</p>
          </div>
          <StageDialog mode="create" />
        </div>

        {stages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">ยังไม่มีสเตจ กดปุ่ม “เพิ่มสเตจ” เพื่อเริ่มต้น</p>
        ) : (
          <div className="space-y-2">
            {stages.map((s, i) => (
              <div
                key={s.id}
                className="flex items-center gap-3 rounded-xl border border-tint/10 bg-tint/[0.02] px-3 py-2.5"
              >
                <GripVertical className="size-4 shrink-0 text-muted-foreground/40" />
                <span className={cn("size-2.5 shrink-0 rounded-full", colorDot(s.color))} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground">{s.label}</div>
                  <div className="text-[11px] text-muted-foreground">
                    โอกาสปิด {s.probability}% · {s.dealCount} ดีล
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    disabled={pending || i === 0}
                    onClick={() => move(i, -1)}
                    aria-label="เลื่อนขึ้น"
                  >
                    <ChevronUp className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    disabled={pending || i === stages.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label="เลื่อนลง"
                  >
                    <ChevronDown className="size-4" />
                  </Button>
                  <StageDialog
                    mode="edit"
                    initial={s}
                    trigger={
                      <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="แก้ไข">
                        <Pencil className="size-3.5" />
                      </Button>
                    }
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7 text-rose-600 hover:text-rose-600 dark:text-rose-300"
                    disabled={pending}
                    onClick={() => remove(s)}
                    aria-label="ลบ"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StageDialog({
  mode,
  initial,
  trigger,
}: {
  mode: "create" | "edit";
  initial?: StageRow;
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const [label, setLabel] = useState(initial?.label ?? "");
  const [color, setColor] = useState(initial?.color ?? "sky");
  const [probability, setProbability] = useState(initial ? String(initial.probability) : "0");

  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setLabel(initial?.label ?? "");
    setColor(initial?.color ?? "sky");
    setProbability(initial ? String(initial.probability) : "0");
  }
  if (!open && wasOpen) setWasOpen(false);

  const submit = () => {
    if (!label.trim()) {
      toast.error("กรอกชื่อสเตจ");
      return;
    }
    start(async () => {
      try {
        const payload = { label: label.trim(), color, probability: probability.trim() ? Number(probability) : 0 };
        if (mode === "edit" && initial) await updateStage(initial.id, payload);
        else await createStage(payload);
        toast.success("บันทึกแล้ว");
        setOpen(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button type="button" size="sm">
            <Plus className="size-4" /> เพิ่มสเตจ
          </Button>
        )}
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "edit" ? "แก้ไขสเตจ" : "เพิ่มสเตจใหม่"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>ชื่อสเตจ</Label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="เช่น เสนอราคา" autoFocus />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>สี</Label>
              <Select value={color} onValueChange={setColor}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COLOR_NAMES.map((c) => (
                    <SelectItem key={c} value={c}>
                      <span className="inline-flex items-center gap-2">
                        <span className={cn("size-2.5 rounded-full", colorDot(c))} />
                        {c}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>โอกาสปิด %</Label>
              <Input
                value={probability}
                onChange={(e) => setProbability(e.target.value.replace(/[^0-9]/g, ""))}
                inputMode="numeric"
                placeholder="0"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            ยกเลิก
          </Button>
          <Button type="button" size="sm" onClick={submit} disabled={pending}>
            {pending ? "กำลังบันทึก..." : "บันทึก"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
