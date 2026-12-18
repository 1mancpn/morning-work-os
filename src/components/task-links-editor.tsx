"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, X, ExternalLink, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateTaskLinks } from "@/lib/actions/tasks";
import { toast } from "sonner";

export type TaskLink = { label: string; url: string };

const PRESETS = ["Prod", "UAT", "Figma", "Repo", "Doc"];

function favicon(url: string) {
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    return `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=32`;
  } catch {
    return null;
  }
}

export function TaskLinksEditor({
  taskId,
  links,
  canEdit,
}: {
  taskId: string;
  links: TaskLink[];
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<TaskLink[]>(links);
  const [pending, start] = useTransition();
  const router = useRouter();

  const save = () => {
    const clean = rows.map((r) => ({ label: r.label.trim(), url: r.url.trim() })).filter((r) => r.label && r.url);
    start(async () => {
      try {
        await updateTaskLinks(taskId, clean);
        toast.success("บันทึกลิงก์แล้ว");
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
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              value={r.label}
              onChange={(e) => setRows((p) => p.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
              placeholder="ชื่อ (Prod/UAT/Figma)"
              list="task-link-presets"
              className="h-8 w-32 shrink-0 text-sm"
            />
            <Input
              value={r.url}
              onChange={(e) => setRows((p) => p.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
              placeholder="https://..."
              className="h-8 flex-1 text-sm"
            />
            <button type="button" onClick={() => setRows((p) => p.filter((_, j) => j !== i))} className="shrink-0 text-muted-foreground hover:text-red-600 dark:text-red-400">
              <X className="size-4" />
            </button>
          </div>
        ))}
        <datalist id="task-link-presets">
          {PRESETS.map((p) => <option key={p} value={p} />)}
        </datalist>
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => setRows((p) => [...p, { label: "", url: "" }])} className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-300 hover:underline">
            <Plus className="size-3.5" /> เพิ่มลิงก์
          </button>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => { setRows(links); setEditing(false); }} disabled={pending}>ยกเลิก</Button>
            <Button type="button" size="sm" onClick={save} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {links.length === 0 ? (
        <p className="text-sm text-muted-foreground">ยังไม่มีลิงก์</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {links.map((l, i) => {
            const fav = favicon(l.url);
            const href = l.url.startsWith("http") ? l.url : `https://${l.url}`;
            return (
              <a
                key={i}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-tint/10 bg-tint/5 px-2.5 py-1.5 text-xs text-foreground transition hover:border-tint/25 hover:bg-tint/10"
              >
                {fav ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={fav} alt="" className="size-4 rounded-sm" />
                ) : (
                  <Link2 className="size-3.5 text-muted-foreground" />
                )}
                <span className="font-medium">{l.label}</span>
                <ExternalLink className="size-3 text-muted-foreground" />
              </a>
            );
          })}
        </div>
      )}
      {canEdit && (
        <button type="button" onClick={() => { setRows(links.length ? links : [{ label: "", url: "" }]); setEditing(true); }} className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground">
          <Pencil className="size-3" /> แก้ไขลิงก์
        </button>
      )}
    </div>
  );
}
