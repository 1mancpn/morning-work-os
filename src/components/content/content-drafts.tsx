"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Layers, Upload, Loader2, Trash2, Download, FileText, Plus, GripVertical } from "lucide-react";
import { ZoomableImage } from "@/components/zoomable-image";
import { deleteContentAttachment, reorderContentDraft } from "@/lib/actions/content";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type DraftFile = { id: string; url: string; name: string; isImage: boolean; isVideo: boolean; size: number | null; version: number | null; order: number; createdAt: string };

function prettySize(n: number | null) {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
const dt = (s: string) => new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(s));

type Version = { version: number | null; files: DraftFile[]; createdAt: string };

function groupVersions(files: DraftFile[]): Version[] {
  const map = new Map<string, DraftFile[]>();
  for (const f of files) {
    const k = f.version != null ? `v${f.version}` : `id${f.id}`;
    (map.get(k) ?? map.set(k, []).get(k)!).push(f);
  }
  return [...map.values()]
    .map((fs) => ({ version: fs[0].version, files: [...fs].sort((a, b) => a.order - b.order), createdAt: fs[0].createdAt }))
    .sort((a, b) => (b.version ?? 0) - (a.version ?? 0)); // latest version on top
}

export function ContentDrafts({ contentId, initial }: { contentId: string; initial: DraftFile[] }) {
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const addVersionRef = useRef<number | null>(null); // target version when adding into an existing set
  const router = useRouter();

  // local copy so drag-reorder is optimistic; re-sync when server data changes
  const [versions, setVersions] = useState(() => groupVersions(initial));
  const [synced, setSynced] = useState(initial);
  if (synced !== initial) { setSynced(initial); setVersions(groupVersions(initial)); }

  const upload = async (files: File[], version?: number) => {
    if (!files.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("kind", "draft");
      if (version != null) fd.append("version", String(version));
      for (const f of files) fd.append("file", f);
      const res = await fetch(`/api/content/${contentId}/files`, { method: "POST", body: fd });
      if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.error ?? "อัปโหลดไม่สำเร็จ"); }
      toast.success(version != null ? `เพิ่ม ${files.length} ไฟล์ใน v${version}` : `เพิ่มเวอร์ชันใหม่ (${files.length} ไฟล์)`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "อัปโหลดล้มเหลว");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
      addVersionRef.current = null;
    }
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? []);
    upload(list, addVersionRef.current ?? undefined);
  };
  const pickNew = () => { addVersionRef.current = null; inputRef.current?.click(); };
  const pickInto = (v: number | null) => { addVersionRef.current = v ?? null; inputRef.current?.click(); };

  const del = (a: DraftFile) => {
    if (!confirm(`ลบ "${a.name}"?`)) return;
    start(async () => {
      try { await deleteContentAttachment(a.id); toast.success("ลบแล้ว"); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  // reorder images within a version (drag-and-drop)
  const reorder = (vKey: string, orderedImageIds: string[]) => {
    setVersions((vs) => vs.map((v) => {
      if ((v.version != null ? `v${v.version}` : `id${v.files[0].id}`) !== vKey) return v;
      const byId = new Map(v.files.map((f) => [f.id, f]));
      const imgs = orderedImageIds.map((id) => byId.get(id)!).filter(Boolean);
      const rest = v.files.filter((f) => !orderedImageIds.includes(f.id));
      return { ...v, files: [...imgs, ...rest] };
    }));
    start(async () => {
      try { await reorderContentDraft(contentId, orderedImageIds); }
      catch (e) { toast.error(e instanceof Error ? e.message : "เรียงลำดับไม่สำเร็จ"); router.refresh(); }
    });
  };

  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
      <div className="flex items-center justify-between border-b border-tint/10 px-4 py-2.5">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground"><Layers className="size-4 text-violet-600 dark:text-violet-300" /> ไฟล์งาน (Draft) <span className="text-xs font-normal text-muted-foreground">({versions.length} เวอร์ชัน)</span></div>
        <button type="button" onClick={pickNew} disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 px-2.5 py-1 text-xs text-muted-foreground hover:bg-tint/5 disabled:opacity-50">
          {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />} {uploading ? "กำลังอัปโหลด…" : "อัปโหลดเวอร์ชันใหม่"}
        </button>
        <input ref={inputRef} type="file" multiple hidden onChange={onPick} accept="image/*,video/*,.pdf,.zip,.psd,.ai,.fig" />
      </div>

      <div className="space-y-3 p-4">
        {versions.length === 0 && (
          <button type="button" onClick={pickNew} disabled={uploading}
            className="flex w-full flex-col items-center gap-1.5 rounded-lg border border-dashed border-tint/10 py-8 text-muted-foreground transition hover:border-tint/20 hover:text-muted-foreground">
            <Upload className="size-5" /> <span className="text-xs">อัปโหลดรูป/วิดีโอ/ไฟล์งาน — เลือกหลายรูปพร้อมกันได้ = 1 เซ็ต/เวอร์ชัน</span>
          </button>
        )}
        {versions.map((v, idx) => {
          const vKey = v.version != null ? `v${v.version}` : `id${v.files[0].id}`;
          const images = v.files.filter((f) => f.isImage);
          const rest = v.files.filter((f) => !f.isImage);
          return (
            <div key={vKey} className={cn("rounded-lg border p-2.5", idx === 0 ? "border-violet-400/30 bg-violet-500/[0.06]" : "border-tint/10 bg-tint/[0.02]")}>
              <div className="mb-2 flex items-center gap-1.5">
                <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums", idx === 0 ? "bg-violet-500/20 text-violet-700 dark:text-violet-200" : "bg-tint/10 text-muted-foreground")}>v{v.version ?? "?"}</span>
                {idx === 0 && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-300">ล่าสุด</span>}
                <span className="text-[11px] text-muted-foreground">{v.files.length} ไฟล์</span>
                <span className="ml-auto flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground">{dt(v.createdAt)}</span>
                  <button type="button" onClick={() => pickInto(v.version)} disabled={uploading} className="inline-flex items-center gap-0.5 rounded border border-tint/10 px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-tint/5"><Plus className="size-3" /> เพิ่มไฟล์</button>
                </span>
              </div>
              {images.length > 0 && <PhotoGrid images={images} vKey={vKey} onReorder={reorder} onDelete={del} pending={pending} />}
              {rest.map((a) => (
                <div key={a.id} className="mt-1.5">
                  {a.isVideo
                    ? <video src={a.url} controls className="max-h-72 w-full rounded-lg border border-tint/10" />
                    : <a href={a.url} download={a.name} className="inline-flex items-center gap-1.5 text-xs text-sky-600 dark:text-sky-300 hover:underline"><FileText className="size-3.5" /> {a.name}</a>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Facebook-style collage with drag-to-reorder.
function PhotoGrid({ images, vKey, onReorder, onDelete, pending }: { images: DraftFile[]; vKey: string; onReorder: (vKey: string, ids: string[]) => void; onDelete: (a: DraftFile) => void; pending: boolean }) {
  const [dragId, setDragId] = useState<string | null>(null);
  const n = images.length;

  const drop = (targetId: string) => {
    if (!dragId || dragId === targetId) { setDragId(null); return; }
    const ids = images.map((i) => i.id);
    const from = ids.indexOf(dragId), to = ids.indexOf(targetId);
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    setDragId(null);
    onReorder(vKey, ids);
  };

  const cell = (a: DraftFile, extra?: string) => (
    <div
      key={a.id}
      draggable
      onDragStart={() => setDragId(a.id)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => drop(a.id)}
      className={cn("group/img relative cursor-grab overflow-hidden rounded-lg border border-tint/10 bg-black/20 active:cursor-grabbing", dragId === a.id && "opacity-50", extra)}
    >
      <ZoomableImage src={a.url} alt={a.name} downloadName={a.name} className="size-full object-cover" />
      <span className="pointer-events-none absolute left-1 top-1 rounded bg-black/60 p-0.5 text-muted-foreground opacity-0 transition group-hover/img:opacity-100"><GripVertical className="size-3.5" /></span>
      <a href={a.url} download={a.name} onClick={(e) => e.stopPropagation()} className="absolute bottom-1 left-1 rounded-md bg-black/60 p-1 text-foreground opacity-0 transition hover:text-foreground group-hover/img:opacity-100"><Download className="size-3.5" /></a>
      <button type="button" onClick={() => onDelete(a)} disabled={pending} className="absolute right-1 top-1 rounded-md bg-black/60 p-1 text-foreground opacity-0 transition hover:text-red-600 dark:text-red-400 group-hover/img:opacity-100"><Trash2 className="size-3.5" /></button>
    </div>
  );

  if (n === 1) return <div className="aspect-video max-h-80">{cell(images[0], "size-full")}</div>;
  if (n === 2) return <div className="grid aspect-[2/1] grid-cols-2 gap-1.5">{images.map((a) => cell(a))}</div>;
  if (n === 3) return (
    <div className="grid aspect-[2/1] grid-cols-2 grid-rows-2 gap-1.5">
      {cell(images[0], "row-span-2")}
      {cell(images[1])}
      {cell(images[2])}
    </div>
  );
  return <div className="grid grid-cols-3 gap-1.5">{images.map((a) => <div key={a.id} className="aspect-square">{cell(a, "size-full")}</div>)}</div>;
}
