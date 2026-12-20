"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeRehypePlugins } from "@/lib/safe-markdown";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RichEditor } from "@/components/common/rich-editor";
import { markdownImg } from "@/components/common/zoomable-image";
import { updateProjectDoc } from "@/lib/actions/projects";
import { toast } from "sonner";

const proseCls =
  "prose dark:prose-invert prose-sm max-w-none prose-p:my-2 prose-headings:mt-3 prose-pre:bg-black/30 prose-li:my-0.5 [&_mark]:rounded [&_mark]:bg-amber-300/30 [&_mark]:px-0.5";

export function ProjectNotes({
  projectId,
  field,
  value: initial,
  canEdit,
  emptyLabel = "ยังไม่มีข้อมูล",
}: {
  projectId: string;
  field: "notes" | "feedback" | "golive";
  value: string | null;
  canEdit: boolean;
  placeholder?: string;
  emptyLabel?: string;
}) {
  const [value, setValue] = useState(initial ?? "");
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const save = () => {
    start(async () => {
      try {
        await updateProjectDoc(projectId, field, value);
        toast.success("บันทึกแล้ว");
        setEditing(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  if (editing) {
    return (
      <div className="space-y-2">
        <RichEditor value={value} onChange={setValue} uploadUrl={`/api/projects/${projectId}/images`} fileUploadUrl={`/api/projects/${projectId}/files`} />
        <div className="flex items-center justify-end gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => { setValue(initial ?? ""); setEditing(false); }} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={save} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {canEdit && (
        <div className="mb-2 flex justify-end">
          <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-tint/10">
            <Pencil className="size-3" /> แก้ไข
          </button>
        </div>
      )}
      {value.trim() ? (
        <div className={proseCls}>
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={safeRehypePlugins} components={{ img: markdownImg("my-2 max-h-96 rounded-lg border border-tint/10") }}>{value}</ReactMarkdown>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      )}
    </div>
  );
}
