"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { approveUser, rejectUser } from "@/lib/actions/approvals";
import { toast } from "sonner";

export function ApprovalActions({ userId, teams }: { userId: string; teams: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const doApprove = (fd: FormData) => {
    start(async () => {
      try {
        const teamRaw = fd.get("teamId") as string | null;
        await approveUser(userId, {
          role: (fd.get("role") as "EMPLOYEE" | "MANAGER") ?? "EMPLOYEE",
          teamId: !teamRaw || teamRaw === "__none__" ? null : teamRaw,
        });
        toast.success("อนุมัติและแจ้งเตือนแล้ว", { icon: "🎉" });
        setApproveOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const doReject = (fd: FormData) => {
    start(async () => {
      try {
        await rejectUser({ userId, reason: fd.get("reason") });
        toast.success("ปฏิเสธและแจ้งเตือนแล้ว");
        setRejectOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="flex gap-2">
      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogTrigger asChild>
          <Button size="sm" className="flex-1 gap-1.5 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/30">
            <Check className="size-4" /> อนุมัติ
          </Button>
        </DialogTrigger>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle>อนุมัติบัญชี</DialogTitle></DialogHeader>
          <form action={doApprove} className="space-y-4">
            <div className="space-y-1.5">
              <Label>กำหนด Role</Label>
              <Select name="role" defaultValue="EMPLOYEE">
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="EMPLOYEE">Employee</SelectItem>
                  <SelectItem value="MANAGER">Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>ทีม (ไม่บังคับ)</Label>
              <Select name="teamId" defaultValue="__none__">
                <SelectTrigger><SelectValue placeholder="ไม่กำหนด" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">ไม่กำหนด</SelectItem>
                  {teams.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">ระบบจะส่งแจ้งเตือนทาง LINE (ถ้าเชื่อมแล้ว) และอีเมลให้พนักงาน</p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setApproveOpen(false)}>ยกเลิก</Button>
              <Button type="submit" disabled={pending}>{pending ? "กำลังอนุมัติ..." : "ยืนยันอนุมัติ"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline" className="gap-1.5 border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300 hover:bg-red-500/10">
            <X className="size-4" /> ปฏิเสธ
          </Button>
        </DialogTrigger>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle>ปฏิเสธคำขอ</DialogTitle></DialogHeader>
          <form action={doReject} className="space-y-4">
            <div className="space-y-1.5">
              <Label>เหตุผล</Label>
              <Textarea name="reason" required rows={3} placeholder="ระบุเหตุผลเพื่อแจ้งให้พนักงานทราบ" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRejectOpen(false)}>ยกเลิก</Button>
              <Button type="submit" disabled={pending} className="bg-red-500/80 hover:bg-red-500">
                {pending ? "กำลังส่ง..." : "ยืนยันปฏิเสธ"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
