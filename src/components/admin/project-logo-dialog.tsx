"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export function ProjectLogoDialog({
  projectId,
  projectName,
  logoUrl,
}: {
  projectId: string;
  projectName: string;
  logoUrl: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const onSave = () => {
    if (!file) return;
    start(async () => {
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(`/api/projects/${projectId}/logo`, { method: "POST", body: fd });
        if (!res.ok) {
          const e = await res.json().catch(() => ({}));
          throw new Error(e.error || "อัปโหลดล้มเหลว");
        }
        toast.success("อัปเดตโลโก้แล้ว");
        setOpen(false);
        setFile(null);
        setPreview(null);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const current = preview ?? logoUrl;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full gap-1.5 border-tint/10 bg-tint/5 text-xs">
          <ImageIcon className="size-3.5" /> โลโก้
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>โลโก้ {projectName}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-3">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-tint/10 bg-tint/5">
            {current ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={current} alt="logo" className="size-full object-contain" />
            ) : (
              <ImageIcon className="size-6 text-muted-foreground" />
            )}
          </div>
          <div className="space-y-1.5">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              hidden
              onChange={(e) => pick(e.target.files?.[0])}
            />
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
              เลือกรูป
            </Button>
            <p className="text-[11px] text-muted-foreground">PNG / JPG / WEBP / SVG · ไม่เกิน 5MB</p>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
          <Button type="button" onClick={onSave} disabled={pending || !file}>
            {pending ? "กำลังอัปโหลด..." : "บันทึก"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
