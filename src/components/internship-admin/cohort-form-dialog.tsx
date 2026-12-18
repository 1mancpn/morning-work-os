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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";
import { upsertCohort } from "@/lib/actions/intern-cohorts";
import { toast } from "sonner";

const COLORS = [
  { value: "emerald", label: "🟢 เขียว" },
  { value: "sky", label: "🔵 ฟ้า" },
  { value: "violet", label: "🟣 ม่วง" },
  { value: "amber", label: "🟡 เหลือง" },
  { value: "rose", label: "🌹 ชมพู" },
  { value: "cyan", label: "🩵 ฟ้าเขียว" },
];

export function CohortFormDialog({
  initial,
  trigger,
}: {
  initial?: {
    id: string;
    name: string;
    description: string | null;
    startDate: Date | null;
    endDate: Date | null;
    color: string | null;
  };
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [color, setColor] = useState(initial?.color ?? "emerald");

  const submit = (fd: FormData) => {
    start(async () => {
      try {
        await upsertCohort({
          id: initial?.id,
          name: fd.get("name"),
          description: fd.get("description"),
          startDate: fd.get("startDate") || null,
          endDate: fd.get("endDate") || null,
          color,
        });
        toast.success(initial ? "อัปเดตแล้ว" : "สร้างกลุ่มแล้ว");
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
            <Plus className="size-4" /> สร้างกลุ่ม
          </Button>
        )}
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{initial ? "แก้ไขกลุ่ม" : "สร้างกลุ่มฝึกงานใหม่"}</DialogTitle>
        </DialogHeader>
        <form action={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="name">ชื่อกลุ่ม</Label>
            <Input
              id="name"
              name="name"
              required
              defaultValue={initial?.name}
              placeholder="เช่น Cohort 2026 Q2 / ม.เกษตร รุ่น 1"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">รายละเอียด (optional)</Label>
            <Textarea
              id="description"
              name="description"
              rows={2}
              defaultValue={initial?.description ?? ""}
              placeholder="เช่น 5 คนจาก ม.เกษตร สาขา CS"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="startDate">วันเริ่ม</Label>
              <Input
                id="startDate"
                name="startDate"
                type="date"
                defaultValue={
                  initial?.startDate
                    ? initial.startDate.toISOString().slice(0, 10)
                    : ""
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="endDate">วันสิ้นสุด</Label>
              <Input
                id="endDate"
                name="endDate"
                type="date"
                defaultValue={
                  initial?.endDate ? initial.endDate.toISOString().slice(0, 10) : ""
                }
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>สี</Label>
            <Select value={color} onValueChange={setColor}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COLORS.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "กำลังบันทึก..." : initial ? "อัปเดต" : "สร้าง"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
