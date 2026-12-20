"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createTeam } from "@/lib/actions/admin";
import { toast } from "sonner";

export function CreateTeamDialog() {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const onSubmit = (formData: FormData) => {
    start(async () => {
      try {
        await createTeam({
          name: formData.get("name"),
          slug: formData.get("slug"),
          description: formData.get("description"),
        });
        toast.success("สร้างทีมเรียบร้อย");
        setOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="size-4" /> สร้างทีม
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>สร้างทีมใหม่</DialogTitle>
          <DialogDescription>ตั้งชื่อและ slug สำหรับทีม</DialogDescription>
        </DialogHeader>
        <form action={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">ชื่อทีม</Label>
            <Input id="name" name="name" required autoFocus placeholder="เช่น Engineering" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="slug">Slug</Label>
            <Input
              id="slug"
              name="slug"
              required
              placeholder="engineering"
              pattern="[a-z0-9-]+"
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">รายละเอียด (ไม่บังคับ)</Label>
            <Textarea id="description" name="description" rows={2} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button type="submit" disabled={pending}>{pending ? "กำลังบันทึก..." : "สร้าง"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
