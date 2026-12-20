"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createKnowledgePage, updateKnowledgePage } from "@/lib/actions/knowledge-pages";
import { toast } from "sonner";
import { Pencil, Plus, ImageIcon, Paperclip } from "lucide-react";

const EMOJIS = ["📖", "🚀", "🎯", "👥", "🔧", "👋", "💬", "❓", "🏢", "💡", "📊", "🎁", "🌱", "⚙️", "🔒", "📝"];

export function PageEditorDialog({
  mode,
  initial,
  parentId,
  trigger,
}: {
  mode: "create" | "edit";
  initial?: { id: string; title: string; content: string; icon: string | null };
  parentId?: string | null;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [icon, setIcon] = useState(initial?.icon ?? "📖");
  const [pending, start] = useTransition();
  const router = useRouter();
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Content is Markdown (rendered by HandbookContent w/ rehypeRaw). Attaching an image
  // inserts standard markdown image syntax at the caret; files insert a markdown link.
  const insertAtCaret = (snippet: string) => {
    setContent((prev) => {
      const ta = taRef.current;
      const start = ta?.selectionStart ?? prev.length;
      const end = ta?.selectionEnd ?? prev.length;
      const next = prev.slice(0, start) + snippet + prev.slice(end);
      requestAnimationFrame(() => {
        if (ta) { const pos = start + snippet.length; ta.focus(); ta.setSelectionRange(pos, pos); }
      });
      return next;
    });
  };

  const uploadImage = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads/image", { method: "POST", body: fd });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "อัปโหลดรูปไม่สำเร็จ");
      const { url } = await res.json();
      insertAtCaret(`\n\n![](${url})\n\n`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "อัปโหลดรูปไม่สำเร็จ");
    }
  };

  const uploadFile = async (file: File) => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads/file", { method: "POST", body: fd });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "อัปโหลดไฟล์ไม่สำเร็จ");
      const { url, name } = await res.json();
      insertAtCaret(`[📎 ${name}](${url})`);
      toast.success("แนบไฟล์แล้ว");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "อัปโหลดไฟล์ไม่สำเร็จ");
    }
  };

  const submit = () => {
    if (!title.trim()) {
      toast.error("กรอกชื่อหน้า");
      return;
    }
    start(async () => {
      try {
        if (mode === "edit" && initial) {
          await updateKnowledgePage({
            id: initial.id,
            title: title.trim(),
            content,
            icon,
          });
          toast.success("บันทึกแล้ว");
        } else {
          await createKnowledgePage({
            title: title.trim(),
            content,
            icon,
            parentId: parentId ?? null,
          });
          toast.success("สร้างหน้าใหม่แล้ว");
        }
        setOpen(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" variant="outline" className="gap-1.5 border-tint/10 bg-tint/5">
            {mode === "edit" ? <Pencil className="size-3.5" /> : <Plus className="size-3.5" />}
            {mode === "edit" ? "แก้ไข" : "สร้างหน้าใหม่"}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === "edit" ? "แก้ไขหน้า" : "หน้าใหม่"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Icon</Label>
            <div className="flex flex-wrap gap-1.5">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setIcon(e)}
                  className={`flex size-9 items-center justify-center rounded-lg border text-lg transition ${
                    icon === e ? "border-amber-500/50 bg-amber-500/15 scale-105" : "border-tint/10 bg-tint/5 hover:bg-tint/10"
                  }`}
                >
                  {e}
                </button>
              ))}
              <Input
                value={icon}
                onChange={(e) => setIcon(e.target.value.slice(0, 4))}
                className="w-16 text-center"
                placeholder="🎨"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="title">ชื่อหน้า</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder="เช่น คู่มือพนักงานใหม่" />
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="content">เนื้อหา (Markdown)</Label>
              <div className="flex items-center gap-1.5">
                <label title="แนบรูป" className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-tint/10 hover:text-foreground">
                  <ImageIcon className="size-3.5" /> รูป
                  <input type="file" accept="image/*" multiple hidden onChange={(e) => { Array.from(e.target.files ?? []).forEach(uploadImage); e.target.value = ""; }} />
                </label>
                <label title="แนบไฟล์" className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-tint/10 hover:text-foreground">
                  <Paperclip className="size-3.5" /> ไฟล์
                  <input type="file" multiple hidden onChange={(e) => { Array.from(e.target.files ?? []).forEach(uploadFile); e.target.value = ""; }} />
                </label>
              </div>
            </div>
            <Textarea
              id="content"
              ref={taRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onPaste={(e) => {
                const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
                if (imgs.length) { e.preventDefault(); imgs.forEach(uploadImage); }
              }}
              rows={16}
              className="font-mono text-sm"
              placeholder={`## หัวข้อ\n\nเนื้อหาอธิบาย...\n\n> 💡 **Tip:** ข้อความ callout\n\n- รายการ 1\n- รายการ 2\n\n### หัวข้อย่อย\n**ตัวหนา** และ *ตัวเอียง*\n\n[ลิงก์](https://...)`}
            />
            <span className="text-[10px] text-muted-foreground">รองรับ # ## ### · **bold** · [link](url) · &gt; 💡 callout · --- divider · แนบ/วางรูปได้</span>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
          <Button onClick={submit} disabled={pending || !title.trim()}>
            {pending ? "กำลังบันทึก..." : mode === "edit" ? "บันทึก" : "สร้าง"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
