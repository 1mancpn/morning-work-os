"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/common/date-picker";
import { updateProfile } from "@/lib/actions/profile";
import { toast } from "sonner";

type Position = { id: string; name: string };
type Department = { id: string; name: string };

export function ProfileForm({
  initial,
  positions,
  departments,
}: {
  initial: {
    name: string | null;
    position: string | null;
    department: string | null;
    phone: string | null;
    bio: string | null;
    birthday: Date | null;
  };
  positions: Position[];
  departments: Department[];
}) {
  const [name, setName] = useState(initial.name ?? "");
  const [position, setPosition] = useState(initial.position ?? "");
  const [department, setDepartment] = useState(initial.department ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [bio, setBio] = useState(initial.bio ?? "");
  const [birthday, setBirthday] = useState<Date | null>(initial.birthday);
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = () => {
    start(async () => {
      try {
        await updateProfile({
          name,
          position,
          department,
          phone,
          bio,
          birthday: birthday ? format(birthday, "yyyy-MM-dd") : null,
        });
        toast.success("บันทึกโปรไฟล์แล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-1.5">
        <Label htmlFor="name">ชื่อ</Label>
        <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อ นามสกุล" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>ตำแหน่ง</Label>
          <Select value={position || "none"} onValueChange={(v) => setPosition(v === "none" ? "" : v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— เลือก —</SelectItem>
              {positions.map((p) => (
                <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
              ))}
              {position && !positions.some((p) => p.name === position) && (
                <SelectItem value={position}>{position}</SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>แผนก</Label>
          <Select value={department || "none"} onValueChange={(v) => setDepartment(v === "none" ? "" : v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— เลือก —</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>
              ))}
              {department && !departments.some((d) => d.name === department) && (
                <SelectItem value={department}>{department}</SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">เบอร์โทร</Label>
          <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} placeholder="0812345678" />
        </div>
        <div className="space-y-1.5">
          <Label>วันเกิด</Label>
          <DatePicker value={birthday} onChange={(d) => setBirthday(d ?? null)} placeholder="เลือกวันเกิด" />
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="bio">แนะนำตัวสั้นๆ</Label>
        <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} placeholder="ทักษะ ความสนใจ หรือสิ่งที่ทำให้ทีมรู้จักคุณมากขึ้น" />
      </div>

      <div className="pt-2">
        <Button onClick={submit} disabled={pending}>
          {pending ? "กำลังบันทึก..." : "บันทึกโปรไฟล์"}
        </Button>
      </div>
    </div>
  );
}
