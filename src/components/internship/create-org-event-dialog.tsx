"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { Plus } from "lucide-react";
import { createOrgEvent } from "@/lib/actions/internship-admin";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type EventType = "ADVISOR_VISIT" | "DEADLINE" | "MEETING" | "ANNOUNCEMENT" | "OTHER";
type Scope = "all" | "cohort" | "intern";

export function CreateOrgEventDialog({
  cohorts,
  interns,
}: {
  cohorts: { id: string; name: string }[];
  interns: { id: string; name: string | null; nickname: string | null }[];
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<EventType>("MEETING");
  const [scope, setScope] = useState<Scope>("all");
  const [cohortId, setCohortId] = useState<string>("none");
  const [internId, setInternId] = useState<string>("none");
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [remindLine, setRemindLine] = useState(true);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const submit = (fd: FormData) => {
    if (!start) {
      toast.error("กรุณาเลือกเวลา");
      return;
    }
    if (scope === "intern" && internId === "none") {
      toast.error("กรุณาเลือก นศ.");
      return;
    }
    if (scope === "cohort" && cohortId === "none") {
      toast.error("กรุณาเลือก cohort");
      return;
    }
    startTransition(async () => {
      try {
        await createOrgEvent({
          type,
          title: fd.get("title"),
          description: fd.get("description") || null,
          location: fd.get("location") || null,
          startAt: start.toISOString(),
          endAt: end ? end.toISOString() : null,
          scope,
          cohortId: scope === "cohort" ? cohortId : null,
          internId: scope === "intern" ? internId : null,
          remindLine,
        });
        toast.success(
          scope === "intern"
            ? `นัด ${interns.find((i) => i.id === internId)?.name ?? "นศ."} แล้ว`
            : "สร้าง event แล้ว",
        );
        setOpen(false);
        setStart(null);
        setEnd(null);
        setScope("all");
        setCohortId("none");
        setInternId("none");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="size-4" /> สร้าง Event
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>สร้าง Event สำหรับฝึกงาน</DialogTitle>
        </DialogHeader>
        <form action={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>สำหรับใคร</Label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { k: "all", label: "ทุกคน" },
                { k: "cohort", label: "Cohort" },
                { k: "intern", label: "นศ. คนเดียว" },
              ] as const).map((opt) => (
                <button
                  key={opt.k}
                  type="button"
                  onClick={() => setScope(opt.k)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs transition",
                    scope === opt.k
                      ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-200"
                      : "border-tint/10 bg-tint/[0.02] text-muted-foreground hover:bg-tint/5",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {scope === "cohort" && (
              <Select value={cohortId} onValueChange={setCohortId}>
                <SelectTrigger><SelectValue placeholder="เลือก cohort" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— เลือก —</SelectItem>
                  {cohorts.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}

            {scope === "intern" && (
              <Select value={internId} onValueChange={setInternId}>
                <SelectTrigger><SelectValue placeholder="เลือก นศ." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— เลือก —</SelectItem>
                  {interns.map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.name ?? "?"}{i.nickname && ` (${i.nickname})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>ประเภท</Label>
            <Select value={type} onValueChange={(v) => setType(v as EventType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="MEETING">💬 ประชุม</SelectItem>
                <SelectItem value="ADVISOR_VISIT">🎓 อาจารย์นิเทศ</SelectItem>
                <SelectItem value="DEADLINE">⏰ Deadline</SelectItem>
                <SelectItem value="ANNOUNCEMENT">📢 ประกาศ</SelectItem>
                <SelectItem value="OTHER">📅 อื่นๆ</SelectItem>
              </SelectContent>
            </Select>
          </div>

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
              <Label>สิ้นสุด (ไม่บังคับ)</Label>
              <DateTimePicker value={end} onChange={(d) => setEnd(d ?? null)} minDate={start ?? undefined} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="location">สถานที่ (ไม่บังคับ)</Label>
            <Input id="location" name="location" placeholder="Meet · Zoom · ออฟฟิศ" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">รายละเอียด</Label>
            <Textarea id="description" name="description" rows={3} />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={remindLine} onCheckedChange={(v) => setRemindLine(!!v)} />
            ส่ง LINE แจ้ง{scope === "intern" ? " นศ. ทันที" : "เมื่อใกล้ถึงเวลา"}
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button type="submit" disabled={pending}>{pending ? "กำลังสร้าง..." : "สร้าง"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
