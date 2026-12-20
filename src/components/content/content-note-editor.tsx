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
import { updateContentField } from "@/lib/actions/content";
import { toast } from "sonner";

const proseCls =
  "prose dark:prose-invert prose-sm max-w-none prose-p:my-2 prose-headings:mt-3 prose-pre:bg-black/30 prose-li:my-0.5 prose-img:rounded-lg [&_mark]:rounded [&_mark]:bg-amber-300/30 [&_mark]:px-0.5 [&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pl-0 [&_ul[data-type=taskList]_li]:flex [&_ul[data-type=taskList]_li]:gap-2";

// Rich-text "รายละเอียด" editor for a content item — same Tiptap editor used across the app.
// Inline images upload to /api/content/[id]/desc-images; files to /api/content/[id]/files.
// (Tiptap nodes are draggable, so inserted images can be repositioned by dragging.)
export function ContentNoteEditor({ contentId, initial }: { contentId: string; initial: string | null }) {
  const [value, setValue] = useState(initial ?? "");
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const save = () => {
    start(async () => {
      try {
        await updateContentField(contentId, "note", value);
        toast.success("บันทึกรายละเอียดแล้ว");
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
        <RichEditor value={value} onChange={setValue} uploadUrl={`/api/content/${contentId}/desc-images`} fileUploadUrl={`/api/content/${contentId}/files`} placeholder="อธิบายรายละเอียด/แคปชัน… ลาก/วางรูปหรือไฟล์ได้ และลากรูปเพื่อย้ายตำแหน่ง" />
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => { setValue(initial ?? ""); setEditing(false); }} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={save} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="group">
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-tint/10">
          <Pencil className="size-3" /> แก้ไข
        </button>
      </div>
      {value.trim() ? (
        <div className={proseCls}>
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={safeRehypePlugins} components={{ img: markdownImg("my-2 max-h-96 rounded-lg border border-tint/10") }}>{value}</ReactMarkdown>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">— ยังไม่มีรายละเอียด —</p>
      )}
    </div>
  );
}
