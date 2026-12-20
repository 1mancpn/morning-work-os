"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { MessageSquareText, Lock, FileText } from "lucide-react";
import { createNote } from "@/lib/actions/notes";
import { toast } from "sonner";

export function QuickNoteDialog({
  targetUserId,
  targetName,
}: {
  targetUserId: string;
  targetName: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const [actionItems, setActionItems] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const reset = () => {
    setContent("");
    setActionItems("");
    setIsPrivate(false);
  };

  const submit = () => {
    if (!content.trim()) return;
    start(async () => {
      try {
        await createNote({
          targetUserId,
          content: content.trim(),
          actionItems: actionItems.trim() || null,
          isPrivate,
        });
        toast.success("บันทึกแล้ว", { icon: "📝" });
        reset();
        setOpen(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5 border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-200 hover:bg-violet-500/20"
        >
          <MessageSquareText className="size-3.5" /> เพิ่ม 1-on-1
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="size-4" /> บันทึก 1-on-1
          </DialogTitle>
          <DialogDescription>
            สำหรับ {targetName ?? "พนักงาน"} · บันทึกได้รวดเร็ว ไม่ต้องเลื่อน
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>บันทึก *</Label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              placeholder="หัวข้อที่คุย / feedback / เรื่องที่ต้องติดตาม"
              maxLength={4000}
              autoFocus
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  submit();
                }
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Action items (ไม่บังคับ)</Label>
            <Textarea
              value={actionItems}
              onChange={(e) => setActionItems(e.target.value)}
              rows={2}
              placeholder="- ทำ A ให้เสร็จก่อนศุกร์&#10;- คุยกับ B เรื่อง C"
              maxLength={2000}
            />
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-tint/10 bg-tint/[0.02] p-2.5 text-sm transition hover:bg-tint/[0.04]">
            <Checkbox
              checked={isPrivate}
              onCheckedChange={(v) => setIsPrivate(!!v)}
              className="mt-0.5"
            />
            <span className="flex-1">
              <span className="flex items-center gap-1.5 font-medium">
                <Lock className="size-3.5 text-amber-600 dark:text-amber-400" /> ส่วนตัว (ซ่อนจากเจ้าของ)
              </span>
              <span className="text-[11px] text-muted-foreground">
                สำหรับ admin/manager เท่านั้น เจ้าตัวจะไม่เห็น
              </span>
            </span>
          </label>
        </div>
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            ยกเลิก
          </Button>
          <Button onClick={submit} disabled={pending || !content.trim()}>
            {pending ? "กำลังบันทึก..." : "บันทึก (Ctrl+Enter)"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
