"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/common/date-picker";
import { createCompanyGoal } from "@/lib/actions/company-goals";
import { toast } from "sonner";

export function CreateCompanyGoalDialog({ users }: { users: { id: string; name: string | null; email: string }[] }) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"WEEKLY" | "MONTHLY" | "QUARTERLY">("QUARTERLY");
  const [status, setStatus] = useState<"PLANNED" | "ACTIVE">("ACTIVE");
  const [ownerId, setOwnerId] = useState<string>("none");
  const [periodStart, setPeriodStart] = useState<Date | null>(null);
  const [periodEnd, setPeriodEnd] = useState<Date | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = (fd: FormData) => {
    if (!periodStart || !periodEnd) {
      toast.error("กรุณาเลือกช่วงเวลา");
      return;
    }
    start(async () => {
      try {
        await createCompanyGoal({
          title: fd.get("title"),
          description: fd.get("description") || null,
          scope,
          status,
          progress: 0,
          ownerId: ownerId === "none" ? null : ownerId,
          periodStart: format(periodStart, "yyyy-MM-dd"),
          periodEnd: format(periodEnd, "yyyy-MM-dd"),
        });
        toast.success("สร้างเป้าบริษัทแล้ว");
        setOpen(false);
        setPeriodStart(null);
        setPeriodEnd(null);
        setOwnerId("none");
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
          <Target className="size-4" /> สร้างเป้าบริษัท
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>เป้าหมายบริษัท</DialogTitle>
        </DialogHeader>
        <form action={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title">ชื่อเป้า</Label>
            <Input id="title" name="title" required autoFocus placeholder="เช่น ปล่อย Morning Standup v2" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">รายละเอียด</Label>
            <Textarea id="description" name="description" rows={3} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Scope</Label>
              <Select value={scope} onValueChange={(v) => setScope(v as typeof scope)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="WEEKLY">สัปดาห์</SelectItem>
                  <SelectItem value="MONTHLY">เดือน</SelectItem>
                  <SelectItem value="QUARTERLY">ไตรมาส</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PLANNED">วางแผน (กำลังจะทำ)</SelectItem>
                  <SelectItem value="ACTIVE">กำลังทำ</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>เริ่ม</Label>
              <DatePicker value={periodStart} onChange={(d) => setPeriodStart(d ?? null)} placeholder="เลือกวัน" />
            </div>
            <div className="space-y-1.5">
              <Label>ถึง</Label>
              <DatePicker value={periodEnd} onChange={(d) => setPeriodEnd(d ?? null)} placeholder="เลือกวัน" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>เจ้าของ</Label>
            <Select value={ownerId} onValueChange={setOwnerId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">ไม่กำหนด</SelectItem>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>{u.name ?? u.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button type="submit" disabled={pending}>{pending ? "กำลังสร้าง..." : "สร้าง"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
