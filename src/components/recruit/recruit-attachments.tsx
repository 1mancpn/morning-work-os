"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, Upload, FileText, Trash2, Download, Loader2 } from "lucide-react";
import { ImageLightbox } from "@/components/common/image-lightbox";
import { deleteRecruitAttachment } from "@/lib/actions/recruit";
import { toast } from "sonner";

export type Attachment = { id: string; url: string; name: string; isImage: boolean; size: number | null };

function prettySize(n: number | null) {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function RecruitAttachments({ recruitId, initial }: { recruitId: string; initial: Attachment[] }) {
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const [lightbox, setLightbox] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const images = initial.filter((a) => a.isImage);
  const files = initial.filter((a) => !a.isImage);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? []);
    if (!list.length) return;
    setUploading(true);
    try {
      for (const file of list) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(`/api/recruit/${recruitId}/files`, { method: "POST", body: fd });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error ?? `อัปโหลด "${file.name}" ไม่สำเร็จ`);
        }
      }
      toast.success("แนบไฟล์แล้ว");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "อัปโหลดล้มเหลว");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const del = (a: Attachment) => {
    if (!confirm(`ลบ "${a.name}"?`)) return;
    start(async () => {
      try { await deleteRecruitAttachment(a.id); toast.success("ลบแล้ว"); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
      <div className="flex items-center justify-between border-b border-tint/10 px-4 py-2.5">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground"><Paperclip className="size-4" /> รูป/ไฟล์แนบประกาศ <span className="text-xs font-normal text-muted-foreground">({initial.length})</span></div>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 px-2.5 py-1 text-xs text-muted-foreground hover:bg-tint/5 disabled:opacity-50">
          {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />} {uploading ? "กำลังอัปโหลด…" : "อัปโหลด"}
        </button>
        <input ref={inputRef} type="file" multiple hidden onChange={onPick} />
      </div>

      <div className="space-y-3 p-4">
        {initial.length === 0 && (
          <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading}
            className="flex w-full flex-col items-center gap-1.5 rounded-lg border border-dashed border-tint/10 py-8 text-muted-foreground transition hover:border-tint/20 hover:text-muted-foreground">
            <Upload className="size-5" /> <span className="text-xs">ลากไฟล์มาวาง หรือคลิกเพื่อแนบรูป/ไฟล์</span>
          </button>
        )}

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {images.map((a, i) => (
              <div key={a.id} className="group relative aspect-square overflow-hidden rounded-lg border border-tint/10 bg-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.url} alt={a.name} loading="lazy" onClick={() => setLightbox(i)}
                  className="size-full cursor-zoom-in object-cover transition hover:brightness-110" />
                <button type="button" onClick={() => del(a)} disabled={pending}
                  className="absolute right-1 top-1 rounded-md bg-black/60 p-1 text-muted-foreground opacity-0 transition hover:text-red-600 dark:text-red-400 group-hover:opacity-100"><Trash2 className="size-3.5" /></button>
              </div>
            ))}
          </div>
        )}
        {lightbox !== null && (
          <ImageLightbox
            images={images.map((a) => ({ url: a.url, name: a.name }))}
            index={lightbox}
            onIndexChange={setLightbox}
            onClose={() => setLightbox(null)}
          />
        )}

        {files.length > 0 && (
          <div className="space-y-1.5">
            {files.map((a) => (
              <div key={a.id} className="group flex items-center gap-2.5 rounded-lg border border-tint/10 bg-tint/[0.02] px-3 py-2">
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">{a.name}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">{prettySize(a.size)}</span>
                <a href={a.url} download={a.name} className="shrink-0 rounded p-1 text-muted-foreground hover:text-foreground"><Download className="size-3.5" /></a>
                <button type="button" onClick={() => del(a)} disabled={pending} className="shrink-0 rounded p-1 text-muted-foreground hover:text-red-600 dark:text-red-400 opacity-0 transition group-hover:opacity-100"><Trash2 className="size-3.5" /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
