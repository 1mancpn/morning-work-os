"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichEditor } from "@/components/common/rich-editor";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/common/date-picker";
import { createAnnouncement } from "@/lib/actions/announcements";
import { toast } from "sonner";

export function CreateAnnouncementDialog() {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [notifyLine, setNotifyLine] = useState(true);
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = (fd: FormData) => {
    const title = String(fd.get("title") ?? "").trim();
    const hasBody = body.replace(/<[^>]*>/g, "").trim().length > 0 || /<(img|a)\b/i.test(body);
    if (!title || !hasBody) {
      toast.error("กรอก title + body ให้ครบ");
      return;
    }
    start(async () => {
      try {
        await createAnnouncement({
          title,
          body,
          pinned,
          notifyLine,
          expiresAt: expiresAt ? expiresAt.toISOString() : null,
        });
        toast.success("ประกาศแล้ว — ส่ง LINE + In-app ให้ทุกคน");
        setOpen(false);
        setPinned(false);
        setNotifyLine(true);
        setExpiresAt(null);
        setBody("");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 border-tint/10 bg-tint/5">
          <Megaphone className="size-4" /> ประกาศ
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>สร้างประกาศใหม่</DialogTitle>
        </DialogHeader>
        <form action={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title">หัวข้อ</Label>
            <Input id="title" name="title" required autoFocus maxLength={200} />
          </div>
          <div className="space-y-1.5">
            <Label>ข้อความ</Label>
            <RichEditor value={body} onChange={setBody} uploadUrl="/api/uploads/image" fileUploadUrl="/api/uploads/file" placeholder="เนื้อหาประกาศ… ลาก/วางรูปเพื่อแนบได้" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>หมดอายุ (ไม่บังคับ)</Label>
              <DatePicker value={expiresAt} onChange={(d) => setExpiresAt(d ?? null)} placeholder="ไม่กำหนด" />
            </div>
            <div className="flex flex-col gap-2 pt-6">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={pinned} onCheckedChange={(v) => setPinned(!!v)} />
                📌 ปักหมุดด้านบน
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={notifyLine} onCheckedChange={(v) => setNotifyLine(!!v)} />
                ส่ง LINE ให้ทุกคน
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button type="submit" disabled={pending}>{pending ? "กำลังส่ง..." : "ประกาศ"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
