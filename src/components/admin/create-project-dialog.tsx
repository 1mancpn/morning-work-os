"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/common/date-picker";
import { UserMultiSelect } from "@/components/admin/user-multi-select";
import { createProject } from "@/lib/actions/projects";
import { toast } from "sonner";

const COLORS = ["#a78bfa", "#60a5fa", "#4ade80", "#fb923c", "#f472b6", "#facc15", "#f87171", "#2dd4bf"];

export function CreateProjectDialog({
  teams,
  users,
}: {
  teams: { id: string; name: string }[];
  users: { id: string; name: string | null; email: string; image?: string | null }[];
}) {
  const [open, setOpen] = useState(false);
  const [color, setColor] = useState(COLORS[0]);
  const [pending, start] = useTransition();

  const [teamId, setTeamId] = useState<string>("none");
  const [ownerId, setOwnerId] = useState<string>("none");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);

  const onSubmit = (fd: FormData) => {
    start(async () => {
      try {
        await createProject({
          name: fd.get("name"),
          slug: fd.get("slug"),
          description: fd.get("description"),
          status: fd.get("status"),
          startDate: startDate ? format(startDate, "yyyy-MM-dd") : null,
          endDate: endDate ? format(endDate, "yyyy-MM-dd") : null,
          teamId: teamId === "none" ? null : teamId,
          ownerId: ownerId === "none" ? null : ownerId,
          memberIds,
          color,
        });
        toast.success("สร้างโปรเจกต์แล้ว");
        setOpen(false);
        setMemberIds([]);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="size-4" /> สร้างโปรเจกต์
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
        <DialogHeader><DialogTitle>สร้างโปรเจกต์ใหม่</DialogTitle></DialogHeader>
        <form action={onSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">ชื่อ</Label>
              <Input id="name" name="name" required autoFocus placeholder="เช่น Morning Standup" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" name="slug" required pattern="[a-z0-9-]+" className="font-mono" placeholder="morning-standup" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">รายละเอียด</Label>
            <Textarea id="description" name="description" rows={2} placeholder="วัตถุประสงค์ / scope" />
          </div>
          <div className="space-y-1.5">
            <Label>สี</Label>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`size-7 rounded-full border-2 transition ${color === c ? "border-white scale-110" : "border-tint/20"}`}
                  style={{ background: c }}
                  aria-label={c}
                />
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>สถานะ</Label>
              <Select name="status" defaultValue="ACTIVE">
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PLANNING">Planning</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="PAUSED">Paused</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>ทีม</Label>
              <Select value={teamId} onValueChange={setTeamId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">ไม่กำหนด</SelectItem>
                  {teams.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>เจ้าของโปรเจกต์</Label>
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
          <div className="space-y-1.5">
            <Label>ผู้เกี่ยวข้อง (สมาชิกที่เข้าร่วม)</Label>
            <UserMultiSelect users={users} value={memberIds} onChange={setMemberIds} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>เริ่ม</Label>
              <DatePicker value={startDate} onChange={(d) => setStartDate(d ?? null)} placeholder="เลือกวันที่" />
            </div>
            <div className="space-y-1.5">
              <Label>เป้าหมายเสร็จ</Label>
              <DatePicker value={endDate} onChange={(d) => setEndDate(d ?? null)} placeholder="เลือกวันที่" />
            </div>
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
