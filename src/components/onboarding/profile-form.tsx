"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/common/date-picker";
import { saveOnboardingProfile } from "@/lib/actions/onboarding";
import { toast } from "sonner";

type Option = { id: string; name: string };

export function OnboardingProfileForm({
  initial,
  positions,
  departments,
}: {
  initial: {
    position: string;
    department: string;
    phone: string;
    bio: string;
    startDate: string;
    birthday: string;
  };
  positions: Option[];
  departments: Option[];
}) {
  const [pending, start] = useTransition();
  const [position, setPosition] = useState(initial.position);
  const [department, setDepartment] = useState(initial.department);
  const [phone, setPhone] = useState(initial.phone);
  const [startDate, setStartDate] = useState<Date | null>(initial.startDate ? new Date(initial.startDate) : null);
  const [birthday, setBirthday] = useState<Date | null>(initial.birthday ? new Date(initial.birthday) : null);

  const onSubmit = (fd: FormData) => {
    start(async () => {
      try {
        await saveOnboardingProfile({
          position,
          department,
          phone,
          bio: fd.get("bio"),
          startDate: startDate ? format(startDate, "yyyy-MM-dd") : null,
          birthday: birthday ? format(birthday, "yyyy-MM-dd") : null,
        });
        toast.success("บันทึกแล้ว");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const currentYear = new Date().getFullYear();

  const canSubmit = !!position && !!phone && phone.length >= 9 && !!birthday;

  return (
    <form action={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="position">ตำแหน่ง <span className="text-red-600 dark:text-red-400">*</span></Label>
          <Select value={position} onValueChange={setPosition} required>
            <SelectTrigger id="position"><SelectValue placeholder="เลือกตำแหน่ง" /></SelectTrigger>
            <SelectContent>
              {positions.length === 0 && (
                <div className="p-2 text-xs text-muted-foreground">ยังไม่มีตำแหน่ง — ให้ admin เพิ่มที่ /admin/options</div>
              )}
              {positions.map((p) => (
                <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="department">แผนก <span className="text-red-600 dark:text-red-400">*</span></Label>
          <Select value={department} onValueChange={setDepartment} required>
            <SelectTrigger id="department"><SelectValue placeholder="เลือกแผนก" /></SelectTrigger>
            <SelectContent>
              {departments.length === 0 && (
                <div className="p-2 text-xs text-muted-foreground">ยังไม่มีแผนก</div>
              )}
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">เบอร์โทร <span className="text-red-600 dark:text-red-400">*</span></Label>
          <Input
            id="phone"
            name="phone"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 15))}
            placeholder="0812345678"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="tel"
          />
        </div>
        <div className="space-y-1.5">
          <Label>วันเกิด <span className="text-red-600 dark:text-red-400">*</span></Label>
          <DatePicker
            value={birthday}
            onChange={(d) => setBirthday(d ?? null)}
            placeholder="เลือกวันเกิด"
            fromYear={1950}
            toYear={currentYear - 15}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>วันที่เริ่มงาน</Label>
          <DatePicker
            value={startDate}
            onChange={(d) => setStartDate(d ?? null)}
            placeholder="เลือกวันเริ่มงาน (ไม่บังคับ)"
            fromYear={2010}
            toYear={currentYear + 1}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="bio">แนะนำตัว (ไม่บังคับ)</Label>
        <Textarea id="bio" name="bio" defaultValue={initial.bio} rows={3} placeholder="ทักษะ / ความสนใจ..." />
      </div>
      <Button type="submit" disabled={pending || !canSubmit}>
        {pending ? "กำลังบันทึก..." : "บันทึกข้อมูล"}
      </Button>
    </form>
  );
}
