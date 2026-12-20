"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeRehypePlugins } from "@/lib/safe-markdown";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RichEditor } from "@/components/common/rich-editor";
import { markdownImg } from "@/components/common/zoomable-image";
import { updateTaskDescription } from "@/lib/actions/tasks";
import { linkifyHtml } from "@/lib/tasks/desc-text";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const proseCls =
  "prose dark:prose-invert prose-sm max-w-none prose-p:my-2 prose-headings:mt-3 prose-pre:bg-black/30 prose-li:my-0.5 prose-img:rounded-lg [&_mark]:rounded [&_mark]:bg-amber-300/30 [&_mark]:px-0.5 [&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pl-0 [&_ul[data-type=taskList]_li]:flex [&_ul[data-type=taskList]_li]:gap-2";

export function TaskDescriptionEditor({
  taskId,
  initial,
  canEdit,
}: {
  taskId: string;
  initial: string | null;
  canEdit: boolean;
}) {
  const [value, setValue] = useState(initial ?? "");
  const [editing, setEditing] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  useEffect(() => setMounted(true), []);

  const saveValue = (v: string, opts?: { toast?: boolean; close?: boolean }) => {
    start(async () => {
      try {
        await updateTaskDescription(taskId, v);
        if (opts?.toast) toast.success("บันทึกรายละเอียดแล้ว");
        if (opts?.close) setEditing(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };
  const save = () => saveValue(value, { toast: true, close: true });

  // Flip the Nth Tiptap taskList checkbox in the HTML and persist immediately.
  const toggleHtmlTask = (html: string, idx: number): string => {
    try {
      const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
      const li = Array.from(doc.querySelectorAll('li[data-type="taskItem"]'))[idx];
      if (!li) return html;
      const checked = li.getAttribute("data-checked") === "true";
      li.setAttribute("data-checked", checked ? "false" : "true");
      const input = li.querySelector('input[type="checkbox"]');
      if (input) { if (checked) input.removeAttribute("checked"); else input.setAttribute("checked", "checked"); }
      return doc.body.innerHTML;
    } catch { return html; }
  };

  // Checkboxes are rendered UNCONTROLLED (defaultChecked) so they toggle natively;
  // we listen to the bubbled change, flip the matching item in the SOURCE html, save.
  const onCheckboxChange = (e: React.ChangeEvent<HTMLDivElement>) => {
    if (!canEdit) return;
    const input = e.target as unknown as HTMLInputElement;
    if (input.tagName !== "INPUT" || input.type !== "checkbox") return;
    const container = e.currentTarget;
    const boxes = Array.from(container.querySelectorAll('li[data-type="taskItem"] input[type="checkbox"]'));
    const idx = boxes.indexOf(input);
    if (idx === -1) return; // not a Tiptap checklist box
    const next = toggleHtmlTask(value, idx);
    setValue(next);
    saveValue(next);
  };

  if (editing) {
    return (
      <div className="space-y-2">
        <RichEditor value={value} onChange={setValue} uploadUrl={`/api/tasks/${taskId}/desc-images`} fileUploadUrl={`/api/tasks/${taskId}/files`} placeholder="อธิบายรายละเอียดงาน… ลาก/วางรูปหรือไฟล์เพื่อแนบได้เลย" />
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => { setValue(initial ?? ""); setEditing(false); }} disabled={pending}>ยกเลิก</Button>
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
        <div className={cn(proseCls, canEdit && "[&_input[type=checkbox]]:cursor-pointer")} onChange={onCheckboxChange}>
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={safeRehypePlugins}
            components={{
              img: markdownImg("my-2 max-h-96 rounded-lg border border-tint/10"),
              input: ({ checked }) =>
                <input type="checkbox" defaultChecked={!!checked} disabled={!canEdit} className="cursor-pointer accent-emerald-500" />,
            }}
          >
            {mounted ? linkifyHtml(value) : value}
          </ReactMarkdown>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">ยังไม่มีรายละเอียด</p>
      )}
    </div>
  );
}
