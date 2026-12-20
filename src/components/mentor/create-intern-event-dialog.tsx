"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { Plus } from "lucide-react";
import { createInternEvent } from "@/lib/actions/mentor-actions";
import { toast } from "sonner";

export function CreateInternEventDialog({
  internshipId,
  internName,
}: {
  internshipId: string;
  internName: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [notifyLine, setNotifyLine] = useState(true);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const submit = (fd: FormData) => {
    if (!start || !end) {
      toast.error("กรุณาเลือกเวลาเริ่มและสิ้นสุด");
      return;
    }
    if (end <= start) {
      toast.error("เวลาสิ้นสุดต้องหลังเวลาเริ่ม");
      return;
    }
    startTransition(async () => {
      try {
        await createInternEvent({
          internshipId,
          title: fd.get("title"),
          description: fd.get("description") || null,
          location: fd.get("location") || null,
          start: start.toISOString(),
          end: end.toISOString(),
          allDay: false,
          notifyLine,
        });
        toast.success(`นัด ${internName ?? "นศ."} แล้ว${notifyLine ? " · ส่ง LINE" : ""}`);
        setOpen(false);
        setStart(null);
        setEnd(null);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 gap-1 border-tint/10 bg-tint/5 text-[11px]">
          <Plus className="size-3" /> นัด
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>นัดประชุมกับ {internName ?? "นักศึกษา"}</DialogTitle>
        </DialogHeader>
        <form action={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title">หัวข้อ</Label>
            <Input id="title" name="title" required autoFocus placeholder="เช่น 1-on-1 · Code review · Mid-term" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>เริ่ม</Label>
              <DateTimePicker value={start} onChange={(d) => setStart(d ?? null)} required />
            </div>
            <div className="space-y-1.5">
              <Label>สิ้นสุด</Label>
              <DateTimePicker value={end} onChange={(d) => setEnd(d ?? null)} minDate={start ?? undefined} required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="location">สถานที่ (ไม่บังคับ)</Label>
            <Input id="location" name="location" placeholder="Meet · Zoom · ออฟฟิศ" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">รายละเอียด (ไม่บังคับ)</Label>
            <Textarea id="description" name="description" rows={3} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={notifyLine} onCheckedChange={(v) => setNotifyLine(!!v)} />
            ส่ง LINE แจ้ง นศ. ทันที
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button type="submit" disabled={pending}>{pending ? "กำลังสร้าง..." : "สร้างนัด"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
