"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Highlight from "@tiptap/extension-highlight";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import {
  Bold, Italic, Strikethrough, Heading1, Heading2, Heading3, List, ListOrdered, ListChecks, Highlighter, Link2, ImageIcon, Paperclip, Quote, Undo2, Redo2, Maximize2, Minimize2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

// Toolbar button. Lives outside RichEditor so React doesn't remount it on every keystroke.
function Btn({ on, active, icon: Icon, title }: { on: () => void; active?: boolean; icon: React.ElementType; title: string }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => { e.preventDefault(); on(); }}
      className={cn("inline-flex size-7 items-center justify-center rounded transition", active ? "bg-tint/15 text-foreground" : "text-muted-foreground hover:bg-tint/10 hover:text-foreground")}
    >
      <Icon className="size-4" />
    </button>
  );
}

export function RichEditor({
  value,
  onChange,
  uploadUrl,
  fileUploadUrl,
  placeholder = "พิมพ์ที่นี่… ลาก/วางรูปหรือไฟล์เพื่อแนบได้เลย",
  stickyToolbar = false,
}: {
  value: string;
  onChange: (html: string) => void;
  uploadUrl?: string;
  fileUploadUrl?: string;
  placeholder?: string;
  // Pin the toolbar below the app topbar (h-16) while scrolling long content.
  stickyToolbar?: boolean;
}) {
  const editorRef = useRef<Editor | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  // Esc leaves fullscreen.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const uploadImage = async (file: File) => {
    if (!uploadUrl || !file.type.startsWith("image/")) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(uploadUrl, { method: "POST", body: fd });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.error || "อัปโหลดรูปไม่สำเร็จ");
      }
      const { url } = await res.json();
      editorRef.current?.chain().focus().setImage({ src: url }).run();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "อัปโหลดรูปไม่สำเร็จ");
    }
  };

  const uploadFile = async (file: File) => {
    if (!fileUploadUrl) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(fileUploadUrl, { method: "POST", body: fd });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        throw new Error(e.error || "อัปโหลดไฟล์ไม่สำเร็จ");
      }
      const { url, name } = await res.json();
      editorRef.current?.chain().focus().insertContent(`<a href="${url}" target="_blank" rel="noopener">📎 ${esc(name)}</a>&nbsp;`).run();
      toast.success("แนบไฟล์แล้ว");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "อัปโหลดไฟล์ไม่สำเร็จ");
    }
  };

  const handleFiles = (files: File[]) => {
    for (const f of files) {
      if (f.type.startsWith("image/") && uploadUrl) uploadImage(f);
      else if (fileUploadUrl) uploadFile(f);
    }
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Highlight,
      Image.configure({ inline: false }),
      Link.configure({ openOnClick: false, autolink: true }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || "",
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: { class: "tiptap prose dark:prose-invert prose-sm max-w-none min-h-[240px] px-3 py-2.5 focus:outline-none" },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (files.length && (uploadUrl || fileUploadUrl)) { event.preventDefault(); handleFiles(files); return true; }
        return false;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (files.length && (uploadUrl || fileUploadUrl)) { event.preventDefault(); handleFiles(files); return true; }
        return false;
      },
    },
  });

  if (editor) editorRef.current = editor;
  if (!editor) return <div className="min-h-[280px] rounded-lg border border-tint/10 bg-tint/[0.02]" />;

  const c = () => editor.chain().focus();

  return (
    <div className={cn(
      "rounded-lg border border-tint/10 bg-tint/[0.02]",
      fullscreen ? "fixed inset-0 z-[100] flex flex-col rounded-none border-0 bg-background" : stickyToolbar ? "" : "overflow-hidden",
    )}>
      <style>{`
        .tiptap ul[data-type="taskList"]{list-style:none;padding-left:0;margin:.4rem 0}
        .tiptap ul[data-type="taskList"] li{display:flex;align-items:flex-start;gap:.5rem;margin:.15rem 0}
        .tiptap ul[data-type="taskList"] li>label{flex:0 0 auto;margin:0;display:inline-flex;align-items:center;height:1.7em;user-select:none}
        .tiptap ul[data-type="taskList"] li>div{flex:1 1 auto;margin:0;min-width:0}
        .tiptap ul[data-type="taskList"] li>div>p{margin:0;line-height:1.7}
        .tiptap ul[data-type="taskList"] input[type=checkbox]{width:1rem;height:1rem;margin:0;cursor:pointer;accent-color:#10b981}
        .tiptap img{max-width:100%;border-radius:8px}
        .tiptap p.is-editor-empty:first-child::before{content:attr(data-placeholder);color:#71717a;float:left;height:0;pointer-events:none}
        .tiptap:focus{outline:none}
      `}</style>
      <div className={cn("flex flex-wrap items-center gap-0.5 rounded-t-lg border-b border-tint/10 bg-tint/[0.02] p-1", fullscreen ? "shrink-0" : stickyToolbar && "sticky top-16 z-10 bg-background/95 backdrop-blur")}>
        <Btn title="ตัวหนา" icon={Bold} active={editor.isActive("bold")} on={() => c().toggleBold().run()} />
        <Btn title="ตัวเอียง" icon={Italic} active={editor.isActive("italic")} on={() => c().toggleItalic().run()} />
        <Btn title="ขีดฆ่า" icon={Strikethrough} active={editor.isActive("strike")} on={() => c().toggleStrike().run()} />
        <Btn title="ไฮไลท์" icon={Highlighter} active={editor.isActive("highlight")} on={() => c().toggleHighlight().run()} />
        <span className="mx-1 h-5 w-px bg-tint/10" />
        <Btn title="หัวข้อใหญ่ (H1)" icon={Heading1} active={editor.isActive("heading", { level: 1 })} on={() => c().toggleHeading({ level: 1 }).run()} />
        <Btn title="หัวข้อรอง (H2)" icon={Heading2} active={editor.isActive("heading", { level: 2 })} on={() => c().toggleHeading({ level: 2 }).run()} />
        <Btn title="หัวข้อย่อย (H3)" icon={Heading3} active={editor.isActive("heading", { level: 3 })} on={() => c().toggleHeading({ level: 3 }).run()} />
        <Btn title="รายการ" icon={List} active={editor.isActive("bulletList")} on={() => c().toggleBulletList().run()} />
        <Btn title="รายการตัวเลข" icon={ListOrdered} active={editor.isActive("orderedList")} on={() => c().toggleOrderedList().run()} />
        <Btn title="เช็คลิสต์" icon={ListChecks} active={editor.isActive("taskList")} on={() => c().toggleTaskList().run()} />
        <Btn title="อ้างอิง" icon={Quote} active={editor.isActive("blockquote")} on={() => c().toggleBlockquote().run()} />
        <Btn
          title="ลิงก์"
          icon={Link2}
          active={editor.isActive("link")}
          on={() => {
            const prev = editor.getAttributes("link").href as string | undefined;
            const url = window.prompt("ใส่ลิงก์ (URL)", prev ?? "https://");
            if (url === null) return;
            if (url === "") c().unsetLink().run();
            else c().setLink({ href: url }).run();
          }}
        />
        {uploadUrl && (
          <label title="แนบรูป" className="inline-flex size-7 cursor-pointer items-center justify-center rounded text-muted-foreground transition hover:bg-tint/10 hover:text-foreground">
            <ImageIcon className="size-4" />
            <input type="file" accept="image/*" multiple hidden onChange={(e) => { Array.from(e.target.files ?? []).forEach((f) => uploadImage(f)); e.target.value = ""; }} />
          </label>
        )}
        {fileUploadUrl && (
          <label title="แนบไฟล์" className="inline-flex size-7 cursor-pointer items-center justify-center rounded text-muted-foreground transition hover:bg-tint/10 hover:text-foreground">
            <Paperclip className="size-4" />
            <input type="file" multiple hidden onChange={(e) => { handleFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
          </label>
        )}
        <span className="mx-1 h-5 w-px bg-tint/10" />
        <Btn title="ย้อนกลับ" icon={Undo2} on={() => c().undo().run()} />
        <Btn title="ทำซ้ำ" icon={Redo2} on={() => c().redo().run()} />
        <span className="ml-auto" />
        <Btn title={fullscreen ? "ออกจากเต็มจอ (Esc)" : "เปิดเต็มจอ"} icon={fullscreen ? Minimize2 : Maximize2} active={fullscreen} on={() => setFullscreen((f) => !f)} />
      </div>
      <div className={cn(fullscreen && "flex-1 overflow-y-auto")}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
