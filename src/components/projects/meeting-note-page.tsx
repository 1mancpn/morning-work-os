"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Trash2, CalendarClock, Pencil, Share2, Video, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { RichEditor } from "@/components/common/rich-editor";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeRehypePlugins } from "@/lib/safe-markdown";
import { markdownImg } from "@/components/common/zoomable-image";
import { updateProjectDoc } from "@/lib/actions/projects";
import { ensureProjectViewShare } from "@/lib/actions/project-share";
import { cn, formatThaiDate } from "@/lib/utils";
import { toast } from "sonner";

type MeetingEntry = { id: string; title: string; date: string; content: string; mode: string };
const MODE_CLS: Record<string, string> = {
  online: "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-200",
  onsite: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200",
};

// notes blob is a JSON object keyed by tab; the "meeting" key holds a JSON array.
function parseNotes(value: string | null): Record<string, string> {
  if (!value) return {};
  try {
    const o = JSON.parse(value);
    if (o && typeof o === "object" && !Array.isArray(o)) return o as Record<string, string>;
  } catch {}
  return { general: value };
}
function parseEntries(v: string | undefined): MeetingEntry[] {
  if (!v) return [];
  try {
    const a = JSON.parse(v);
    if (Array.isArray(a)) return a.filter((x) => x && typeof x.id === "string").map((x) => ({ id: x.id, title: x.title ?? "", date: x.date ?? "", content: x.content ?? "", mode: x.mode ?? "" }));
  } catch {}
  return [];
}

export function MeetingNotePage({
  projectId,
  slug,
  projectName,
  notesValue,
  entryId,
  canEdit,
}: {
  projectId: string;
  slug: string;
  projectName: string;
  notesValue: string | null;
  entryId: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const initial = parseEntries(parseNotes(notesValue).meeting).find((e) => e.id === entryId);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [mode, setMode] = useState(initial?.mode ?? "");
  const [editing, setEditing] = useState(false);

  // back / "view all" → the ประชุม list tab the entry was opened from
  const backHref = `/projects/${slug}/note/meeting`;

  const persist = (mutate: (arr: MeetingEntry[]) => MeetingEntry[], after?: () => void) => {
    const obj = parseNotes(notesValue);
    obj.meeting = JSON.stringify(mutate(parseEntries(obj.meeting)));
    start(async () => {
      try {
        await updateProjectDoc(projectId, "notes", JSON.stringify(obj));
        toast.success("บันทึกแล้ว");
        router.refresh();
        after?.();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const save = () => persist((arr) => arr.map((e) => (e.id === entryId ? { ...e, title: title.trim() || "การประชุม", date, content, mode } : e)), () => setEditing(false));
  const cancel = () => { setTitle(initial?.title ?? ""); setDate(initial?.date ?? ""); setContent(initial?.content ?? ""); setMode(initial?.mode ?? ""); setEditing(false); };
  const del = () => {
    if (!confirm("ลบการประชุมครั้งนี้?")) return;
    persist((arr) => arr.filter((e) => e.id !== entryId), () => router.push(backHref));
  };
  const shareLink = () => {
    start(async () => {
      try {
        const { token, slug: s } = await ensureProjectViewShare(projectId);
        const url = `${window.location.origin}/share/${s}/${token}/note-meeting/${entryId}`;
        await navigator.clipboard.writeText(url);
        toast.success("คัดลอกลิงก์แชร์แล้ว — ส่งให้ลูกค้าเปิดดูได้เลย (ดูอย่างเดียว)");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "สร้างลิงก์ไม่สำเร็จ");
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" /> {projectName} · ประชุม
        </Link>
        <div className="flex items-center gap-2">
          {canEdit && (
            <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={shareLink} disabled={pending}>
              <Share2 className="size-4" /> แชร์ลิงก์
            </Button>
          )}
          {canEdit && (editing ? (
            <Button type="button" size="sm" variant="ghost" className="gap-1.5 text-red-600 dark:text-red-400" onClick={del} disabled={pending}>
              <Trash2 className="size-4" /> ลบ
            </Button>
          ) : (
            <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => setEditing(true)}>
              <Pencil className="size-4" /> แก้ไข
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        {canEdit && editing ? (
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="หัวข้อการประชุม เช่น ประชุม Kickoff" className="text-base font-semibold" />
        ) : (
          <h1 className="text-xl font-semibold text-foreground">{title || "การประชุม"}</h1>
        )}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarClock className="size-4 shrink-0 text-sky-600 dark:text-sky-300" />
          {canEdit && editing ? (
            <DateTimePicker value={date ? new Date(date) : null} onChange={(d) => setDate(d ? d.toISOString() : "")} />
          ) : (
            <span>{date ? formatThaiDate(new Date(date)) : "ไม่ระบุวันที่"}</span>
          )}
        </div>
        {canEdit && editing ? (
          <div className="flex items-center gap-2">
            {(["online", "onsite"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(mode === m ? "" : m)}
                className={cn("inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition", mode === m ? MODE_CLS[m] : "border-tint/15 text-muted-foreground hover:bg-tint/5")}>
                {m === "online" ? <Video className="size-4" /> : <MapPin className="size-4" />} {m === "online" ? "ออนไลน์" : "ออนไซต์"}
              </button>
            ))}
          </div>
        ) : mode && MODE_CLS[mode] ? (
          <span className={cn("inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium", MODE_CLS[mode])}>
            {mode === "online" ? <Video className="size-3" /> : <MapPin className="size-3" />} {mode === "online" ? "ออนไลน์" : "ออนไซต์"}
          </span>
        ) : null}
      </div>

      <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        <div className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">รายละเอียด / สรุปการประชุม</div>
        {canEdit && editing ? (
          <RichEditor value={content} onChange={setContent} uploadUrl={`/api/projects/${projectId}/images`} fileUploadUrl={`/api/projects/${projectId}/files`} stickyToolbar />
        ) : (
          <div className="prose dark:prose-invert prose-sm max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={safeRehypePlugins} components={{ img: markdownImg("my-2 max-h-96 rounded-lg border border-tint/10") }}>{content || "—"}</ReactMarkdown>
          </div>
        )}
      </div>

      {canEdit && editing && (
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="outline" onClick={cancel} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={save} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </div>
      )}
    </div>
  );
}
