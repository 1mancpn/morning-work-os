"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import "@uiw/react-md-editor/markdown-editor.css";
import { toast } from "sonner";

// Full-featured markdown editor (toolbar: bold/italic/heading/list/checklist/
// link/image/code/table/quote + preview + fullscreen). Client-only.
const MDEditor = dynamic(() => import("@uiw/react-md-editor"), { ssr: false });

export function MarkdownEditor({
  value,
  onChange,
  height = 380,
  uploadUrl,
}: {
  value: string;
  onChange: (v: string) => void;
  height?: number;
  uploadUrl?: string;
}) {
  const [uploading, setUploading] = useState(false);

  const uploadImages = async (files: File[]) => {
    if (!uploadUrl) return;
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) return;
    setUploading(true);
    try {
      let md = value;
      for (const f of images) {
        const fd = new FormData();
        fd.append("file", f);
        const res = await fetch(uploadUrl, { method: "POST", body: fd });
        if (!res.ok) {
          const e = await res.json().catch(() => ({}));
          throw new Error(e.error || "อัปโหลดรูปไม่สำเร็จ");
        }
        const { url } = await res.json();
        md += `\n![${f.name}](${url})\n`;
      }
      onChange(md);
      toast.success("แนบรูปแล้ว");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "อัปโหลดรูปไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      data-color-mode="dark"
      className="relative overflow-hidden rounded-lg border border-tint/10"
      onDrop={(e) => {
        const files = Array.from(e.dataTransfer.files);
        if (uploadUrl && files.some((f) => f.type.startsWith("image/"))) {
          e.preventDefault();
          e.stopPropagation();
          uploadImages(files);
        }
      }}
      onPaste={(e) => {
        const files = Array.from(e.clipboardData.files);
        if (uploadUrl && files.some((f) => f.type.startsWith("image/"))) {
          e.preventDefault();
          uploadImages(files);
        }
      }}
    >
      <MDEditor value={value} onChange={(v) => onChange(v ?? "")} height={height} preview="edit" />
      <div className="flex items-center justify-between border-t border-tint/10 bg-tint/[0.02] px-2 py-1 text-[11px] text-muted-foreground">
        <span>{uploading ? "กำลังอัปโหลดรูป…" : uploadUrl ? "ลาก/วางรูปเพื่อแนบ • รองรับ Markdown" : "รองรับ Markdown"}</span>
        {uploadUrl && (
          <label className="cursor-pointer text-sky-600 dark:text-sky-300 hover:underline">
            แนบรูป
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                uploadImages(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}
