"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function TaskAttachmentUpload({ taskId }: { taskId: string }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [dragOver, setDragOver] = useState(false);

  const upload = (files: File[]) => {
    if (files.length === 0) return;
    const form = new FormData();
    for (const f of files) form.append("files", f);
    start(async () => {
      try {
        const res = await fetch(`/api/tasks/${taskId}/attachments`, {
          method: "POST",
          body: form,
        });
        const data = (await res.json().catch(() => null)) as { created?: unknown[]; error?: string } | null;
        if (!res.ok) throw new Error(data?.error ?? `upload failed (${res.status})`);
        const n = data?.created?.length ?? 0;
        toast.success(`อัปโหลดแล้ว ${n} ไฟล์`);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "อัปโหลดล้มเหลว");
      }
    });
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const files: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      upload(files);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    upload(files);
  };

  return (
    <div
      onPaste={onPaste}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
      className={cn(
        "flex items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-3 text-xs transition",
        dragOver
          ? "border-emerald-400/40 bg-emerald-500/[0.06] text-emerald-700 dark:text-emerald-200"
          : "border-tint/10 bg-tint/[0.02] text-muted-foreground",
      )}
      tabIndex={0}
    >
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          upload(files);
          e.target.value = "";
        }}
      />
      <Upload className="size-4 shrink-0" />
      <span className="flex-1 truncate">
        {pending
          ? "กำลังอัปโหลด..."
          : dragOver
            ? "วางไฟล์ที่นี่"
            : "ลากไฟล์ / กด Ctrl+V วางรูป / คลิกเพื่อเลือก"}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => fileInput.current?.click()}
        className="h-7 px-2 text-xs"
      >
        เลือกไฟล์
      </Button>
    </div>
  );
}

export function DeletableAttachmentList({
  attachments,
}: {
  attachments: Array<{ id: string; filename: string; source: string }>;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);

  const onDelete = async (id: string, filename: string) => {
    if (!confirm(`ลบ ${filename}?`)) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/task-attachments/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`delete failed (${res.status})`);
      toast.success("ลบแล้ว");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ล้มเหลว");
    } finally {
      setDeleting(null);
    }
  };

  const manualOnly = attachments.filter((a) => a.source === "MANUAL");
  if (manualOnly.length === 0) return null;

  return (
    <ul className="space-y-1 text-xs">
      {manualOnly.map((a) => (
        <li key={a.id} className="flex items-center gap-2 text-muted-foreground">
          <span className="truncate">{a.filename}</span>
          <button
            type="button"
            onClick={() => onDelete(a.id, a.filename)}
            disabled={deleting === a.id}
            className="text-muted-foreground hover:text-red-600 dark:text-red-400 disabled:opacity-50"
            aria-label="ลบ"
          >
            <X className="size-3" />
          </button>
        </li>
      ))}
    </ul>
  );
}
