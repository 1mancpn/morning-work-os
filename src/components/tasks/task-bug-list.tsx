"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2, Circle, CheckCircle2, MessageSquareText } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { updateTaskBugs } from "@/lib/actions/tasks";
import { cn, formatThaiDateShort } from "@/lib/utils";
import { toast } from "sonner";

export type Bug = { id: string; title: string; status: "open" | "fixed"; feedbackId?: string | null; createdAt: string };
export type FeedbackOption = { id: string; date: string; text: string };

const NONE = "__none";

export function TaskBugList({
  taskId,
  projectSlug,
  initial,
  feedbackOptions,
  canEdit,
}: {
  taskId: string;
  projectSlug: string | null;
  initial: Bug[];
  feedbackOptions: FeedbackOption[];
  canEdit: boolean;
}) {
  const [bugs, setBugs] = useState<Bug[]>(initial);
  const [filter, setFilter] = useState<"all" | "open" | "fixed">("all");
  const [draft, setDraft] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const fbById = new Map(feedbackOptions.map((f) => [f.id, f]));
  const fbLabel = (f: FeedbackOption) => `${f.date ? formatThaiDateShort(new Date(f.date)) : "—"} · ${f.text.replace(/\s+/g, " ").slice(0, 40)}`;

  const persist = (next: Bug[]) => {
    setBugs(next);
    start(async () => {
      try { await updateTaskBugs(taskId, next); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ"); }
    });
  };

  const add = () => {
    if (!draft.trim()) return;
    persist([...bugs, { id: crypto.randomUUID(), title: draft.trim(), status: "open", feedbackId: null, createdAt: new Date().toISOString() }]);
    setDraft("");
  };
  const patch = (id: string, fn: (b: Bug) => Bug) => persist(bugs.map((b) => (b.id === id ? fn(b) : b)));
  const remove = (id: string) => persist(bugs.filter((b) => b.id !== id));

  const openCount = bugs.filter((b) => b.status === "open").length;
  const fixedCount = bugs.filter((b) => b.status === "fixed").length;
  const shown = filter === "all" ? bugs : bugs.filter((b) => b.status === filter);

  const TABS = [
    { key: "all" as const, label: "ทั้งหมด", count: bugs.length, dot: "bg-tint/40" },
    { key: "open" as const, label: "เปิด", count: openCount, dot: "bg-red-500" },
    { key: "fixed" as const, label: "แก้แล้ว", count: fixedCount, dot: "bg-emerald-500" },
  ];

  return (
    <div className="space-y-3">
      {/* filter tabs */}
      {bugs.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {TABS.map((t) => {
            const on = filter === t.key;
            return (
              <button key={t.key} type="button" onClick={() => setFilter(t.key)}
                className={cn("flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm transition-colors", on ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground")}>
                <span className={cn("size-2 rounded-full", t.dot)} />
                {t.label}
                <span className="rounded-full bg-tint/10 px-1.5 text-[10px] tabular-nums text-muted-foreground">{t.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* list */}
      {shown.length === 0 ? (
        <p className="rounded-lg border border-dashed border-tint/10 bg-tint/[0.02] py-6 text-center text-sm text-muted-foreground">
          {bugs.length === 0 ? "ยังไม่มี bug — เพิ่มด้านล่าง" : filter === "open" ? "ไม่มี bug ที่เปิดอยู่ 🎉" : "ยังไม่มี bug ที่แก้แล้ว"}
        </p>
      ) : (
        <div className="divide-y divide-tint/10 overflow-hidden rounded-lg border border-tint/10">
          {shown.map((b) => {
            const fb = b.feedbackId ? fbById.get(b.feedbackId) : undefined;
            return (
              <div key={b.id} className={cn("flex items-center gap-2 bg-tint/[0.02] px-2.5 py-2", b.status === "fixed" && "opacity-70")}>
                {/* status toggle */}
                <button type="button" disabled={!canEdit || pending} title={b.status === "fixed" ? "ทำเป็นเปิด" : "ทำเป็นแก้แล้ว"}
                  onClick={() => patch(b.id, (x) => ({ ...x, status: x.status === "fixed" ? "open" : "fixed" }))}
                  className="shrink-0">
                  {b.status === "fixed"
                    ? <CheckCircle2 className="size-4 text-emerald-500" />
                    : <Circle className="size-4 text-red-500" />}
                </button>

                {/* title */}
                {canEdit ? (
                  <input
                    defaultValue={b.title}
                    onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== b.title) patch(b.id, (x) => ({ ...x, title: v })); }}
                    className={cn("min-w-0 flex-1 bg-transparent text-sm outline-none", b.status === "fixed" && "line-through")}
                  />
                ) : (
                  <span className={cn("min-w-0 flex-1 truncate text-sm", b.status === "fixed" && "line-through")}>{b.title}</span>
                )}

                {/* feedback link / picker */}
                {canEdit ? (
                  <Select value={b.feedbackId ?? NONE} onValueChange={(v) => patch(b.id, (x) => ({ ...x, feedbackId: v === NONE ? null : v }))}>
                    <SelectTrigger className="h-7 w-auto max-w-[40%] shrink-0 gap-1 border-tint/10 bg-tint/5 px-2 text-[11px]">
                      {fb ? <span className="flex items-center gap-1 truncate text-sky-600 dark:text-sky-300"><MessageSquareText className="size-3 shrink-0" />{fb.date ? formatThaiDateShort(new Date(fb.date)) : "feedback"}</span> : <SelectValue placeholder="ผูก feedback" />}
                    </SelectTrigger>
                    <SelectContent className="max-w-[min(90vw,28rem)]">
                      <SelectItem value={NONE}>— ไม่ผูก feedback —</SelectItem>
                      {feedbackOptions.map((f) => (
                        <SelectItem key={f.id} value={f.id}><span className="line-clamp-1">{fbLabel(f)}</span></SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : fb && projectSlug ? (
                  <Link href={`/projects/${projectSlug}/feedback`} className="inline-flex shrink-0 items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-1.5 py-0.5 text-[11px] text-sky-600 dark:text-sky-300">
                    <MessageSquareText className="size-3" />{fb.date ? formatThaiDateShort(new Date(fb.date)) : "feedback"}
                  </Link>
                ) : null}

                {canEdit && (
                  <button type="button" disabled={pending} onClick={() => remove(b.id)} title="ลบ bug" className="shrink-0 rounded p-1 text-muted-foreground transition hover:bg-red-500/10 hover:text-red-500">
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* add */}
      {canEdit && (
        <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex gap-2">
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="เพิ่ม bug ใหม่…" className="min-w-0 flex-1 rounded-lg border border-tint/10 bg-background px-3 py-1.5 text-sm outline-none focus:border-tint/30" />
          <Button type="submit" size="sm" disabled={pending || !draft.trim()} className="gap-1.5"><Plus className="size-4" /> เพิ่ม</Button>
        </form>
      )}
    </div>
  );
}
