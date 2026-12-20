"use client";

import { useEffect, useState, useTransition } from "react";
import { UserMinus, AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getOffboardPreview, offboardUser, type OffboardPreview } from "@/lib/actions/admin";
import { toast } from "sonner";

export function OffboardDialog({
  userId,
  userName,
  open,
  onOpenChange,
}: {
  userId: string;
  userName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [preview, setPreview] = useState<OffboardPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [reassignTo, setReassignTo] = useState<string>("");
  const [transferTo, setTransferTo] = useState<string>("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) {
      setPreview(null);
      setReassignTo("");
      setTransferTo("");
      return;
    }
    setLoading(true);
    getOffboardPreview(userId)
      .then((p) => setPreview(p))
      .catch((e) => toast.error(e instanceof Error ? e.message : "โหลดข้อมูลล้มเหลว"))
      .finally(() => setLoading(false));
  }, [open, userId]);

  const needsReassign = (preview?.openTasksCount ?? 0) > 0;
  const needsTransfer = (preview?.managedTeams.length ?? 0) > 0;
  const canSubmit =
    !!preview &&
    (!needsReassign || !!reassignTo) &&
    (!needsTransfer || !!transferTo);

  const onConfirm = () => {
    start(async () => {
      try {
        const result = await offboardUser({
          userId,
          reassignTasksTo: reassignTo || null,
          transferTeamsTo: transferTo || null,
        });
        toast.success(
          `Offboard เรียบร้อย — โอนงาน ${result.tasksReassigned} · โอนทีม ${result.teamsTransferred}`,
        );
        onOpenChange(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-300">
            <UserMinus className="size-5" /> Offboard {userName}
          </DialogTitle>
          <DialogDescription>
            ปิดบัญชีถาวร + ตัดการเชื่อมต่อ LINE/Jira + โอนงานและทีมให้คนอื่น
          </DialogDescription>
        </DialogHeader>

        {loading || !preview ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-3 text-xs text-amber-700 dark:text-amber-200/80">
              <div className="mb-1 flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-200">
                <AlertTriangle className="size-3.5" /> สิ่งที่ระบบจะทำ
              </div>
              <ul className="ml-4 list-disc space-y-0.5">
                <li>ตั้ง active = false (login ไม่ได้)</li>
                {preview.lineLinked && <li>ตัดการเชื่อมต่อ LINE</li>}
                {preview.jiraLinked && <li>ลบ Jira credentials</li>}
                {needsReassign && <li>โอนงานค้าง {preview.openTasksCount} รายการ</li>}
                {needsTransfer && <li>โอน {preview.managedTeams.length} ทีมที่เป็น manager</li>}
                <li>บันทึก audit log</li>
              </ul>
              <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-200/60">
                ประวัติ check-in / leave / weekly report / goal เก่าจะคงไว้
              </p>
            </div>

            {needsReassign && (
              <div className="space-y-1.5">
                <Label htmlFor="reassign">โอนงานค้าง ({preview.openTasksCount}) ให้</Label>
                <Select value={reassignTo} onValueChange={setReassignTo}>
                  <SelectTrigger id="reassign">
                    <SelectValue placeholder="เลือกพนักงาน" />
                  </SelectTrigger>
                  <SelectContent>
                    {preview.candidates.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name ?? c.email} · {c.role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {needsTransfer && (
              <div className="space-y-1.5">
                <Label htmlFor="transfer">
                  โอนทีม ({preview.managedTeams.map((t) => t.name).join(", ")}) ให้
                </Label>
                <Select value={transferTo} onValueChange={setTransferTo}>
                  <SelectTrigger id="transfer">
                    <SelectValue placeholder="เลือก manager คนใหม่" />
                  </SelectTrigger>
                  <SelectContent>
                    {preview.candidates
                      .filter((c) => ["MANAGER", "CEO", "ADMIN"].includes(c.role))
                      .map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name ?? c.email} · {c.role}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            ยกเลิก
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!canSubmit || pending}
            onClick={onConfirm}
          >
            {pending ? "กำลัง offboard..." : "ยืนยัน Offboard"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
