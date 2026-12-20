"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnchoredDropdown } from "@/components/common/anchored-dropdown";
import Link from "next/link";
import { Plus, Trash2, MessageSquareText, CalendarDays, Link2, Check, ChevronDown, Search, CircleDot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ChecklistEditor, parseChecklist, checklistProgress, type ChecklistItem } from "@/components/common/checklist-editor";
import { updateProjectDoc } from "@/lib/actions/projects";
import { cn, formatThaiDateShort } from "@/lib/utils";
import { taskHref } from "@/lib/tasks/href";
import { toast } from "sonner";

export type FeedbackTaskRef = { id: string; code: string | null; number: number; title: string; status: string };

type Entry = {
  id: string;
  date: string; // YYYY-MM-DD
  text: string;
  checklist: ChecklistItem[];
  linkedTaskIds: string[];
  createdAt: string;
};

function parseEntries(value: string | null): Entry[] {
  if (!value) return [];
  try {
    const a = JSON.parse(value);
    if (!Array.isArray(a)) return [];
    return a
      .filter((e) => e && typeof e.id === "string")
      .map((e) => ({
        id: e.id,
        date: typeof e.date === "string" ? e.date : "",
        text: typeof e.text === "string" ? e.text : "",
        checklist: parseChecklist(e.checklist),
        linkedTaskIds: Array.isArray(e.linkedTaskIds) ? e.linkedTaskIds.filter((x: unknown): x is string => typeof x === "string") : [],
        createdAt: typeof e.createdAt === "string" ? e.createdAt : new Date().toISOString(),
      }));
  } catch {}
  return [];
}

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function ProjectFeedbackLog({
  projectId,
  slug,
  value,
  canEdit,
  tasks,
}: {
  projectId: string;
  slug: string;
  value: string | null;
  canEdit: boolean;
  tasks: FeedbackTaskRef[];
}) {
  const [entries, setEntries] = useState<Entry[]>(() => parseEntries(value));
  const [adding, setAdding] = useState(false);
  const [date, setDate] = useState(todayStr());
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");
  const [pending, start] = useTransition();
  const router = useRouter();

  // "เขียนการ์ดแล้ว" = an entry has at least one linked task.
  const isWritten = (e: Entry) => e.linkedTaskIds.length > 0;

  const persist = (next: Entry[]) => {
    setEntries(next);
    start(async () => {
      try {
        await updateProjectDoc(projectId, "feedbackLog", JSON.stringify(next));
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  // newest day first
  const ordered = [...entries].sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt));
  const pendingCount = ordered.filter((e) => !isWritten(e)).length;
  const doneCount = ordered.filter(isWritten).length;
  const shown = filter === "pending" ? ordered.filter((e) => !isWritten(e)) : filter === "done" ? ordered.filter(isWritten) : ordered;

  const TABS = [
    { key: "all" as const, label: "ทั้งหมด", count: ordered.length, dot: "bg-sky-500" },
    { key: "pending" as const, label: "รอเขียนการ์ด", count: pendingCount, dot: "bg-amber-500" },
    { key: "done" as const, label: "เขียนแล้ว", count: doneCount, dot: "bg-emerald-500" },
  ];

  const add = () => {
    if (!text.trim()) return;
    const entry: Entry = { id: crypto.randomUUID(), date: date || todayStr(), text: text.trim(), checklist: [], linkedTaskIds: [], createdAt: new Date().toISOString() };
    persist([entry, ...entries]);
    setText("");
    setDate(todayStr());
    setAdding(false);
  };
  const update = (id: string, fn: (e: Entry) => Entry) => persist(entries.map((e) => (e.id === id ? fn(e) : e)));
  const remove = (id: string) => { if (confirm("ลบ feedback นี้?")) persist(entries.filter((e) => e.id !== id)); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <MessageSquareText className="size-4 text-sky-600 dark:text-sky-300" /> บันทึก feedback ลูกค้าแต่ละวัน — ติดตามว่าเขียนการ์ดแล้วหรือยัง
        </p>
        {canEdit && !adding && (
          <Button type="button" size="sm" className="gap-1.5" onClick={() => setAdding(true)}><Plus className="size-4" /> เพิ่ม feedback</Button>
        )}
      </div>

      {canEdit && adding && (
        <form onSubmit={(e) => { e.preventDefault(); add(); }} className="space-y-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <CalendarDays className="size-4 text-muted-foreground" />
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-8 rounded-md border border-tint/10 bg-tint/5 px-2 text-sm text-foreground outline-none focus:border-tint/30" />
          </div>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="ลูกค้า feedback อะไรมาบ้าง…" autoFocus />
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => { setAdding(false); setText(""); }} disabled={pending}>ยกเลิก</Button>
            <Button type="submit" size="sm" disabled={pending}>เพิ่ม</Button>
          </div>
        </form>
      )}

      {/* Category sub-tabs — by card-written status, pill style matching the board tabs */}
      {ordered.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {TABS.map((t) => {
            const on = filter === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter(t.key)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors",
                  on ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground",
                )}
              >
                <span className={cn("size-2 rounded-full", t.dot)} />
                {t.label}
                <span className="rounded-full bg-tint/10 px-1.5 text-[10px] tabular-nums text-muted-foreground">{t.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {ordered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-10 text-center text-sm text-muted-foreground">ยังไม่มี feedback — กด “เพิ่ม feedback” เพื่อเริ่มบันทึก</p>
      ) : shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-8 text-center text-sm text-muted-foreground">
          {filter === "pending" ? "ไม่มีรายการที่รอเขียนการ์ด — เขียนครบแล้ว 🎉" : "ยังไม่มีรายการที่เขียนการ์ดแล้ว"}
        </p>
      ) : (
        <div className="space-y-3">
          {shown.map((e) => (
            <EntryCard
              key={e.id}
              entry={e}
              slug={slug}
              tasks={tasks}
              canEdit={canEdit}
              pending={pending}
              onDelete={() => remove(e.id)}
              onText={(text) => update(e.id, (x) => ({ ...x, text }))}
              onDate={(date) => update(e.id, (x) => ({ ...x, date }))}
              onChecklist={(checklist) => update(e.id, (x) => ({ ...x, checklist }))}
              onLinks={(linkedTaskIds) => update(e.id, (x) => ({ ...x, linkedTaskIds }))}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function EntryCard({
  entry,
  slug,
  tasks,
  canEdit,
  pending,
  onDelete,
  onText,
  onDate,
  onChecklist,
  onLinks,
}: {
  entry: Entry;
  slug: string;
  tasks: FeedbackTaskRef[];
  canEdit: boolean;
  pending: boolean;
  onDelete: () => void;
  onText: (v: string) => void;
  onDate: (v: string) => void;
  onChecklist: (items: ChecklistItem[]) => void;
  onLinks: (ids: string[]) => void;
}) {
  const [text, setText] = useState(entry.text);
  const ck = checklistProgress(entry.checklist);
  const hasCard = entry.linkedTaskIds.length > 0;
  const linked = tasks.filter((t) => entry.linkedTaskIds.includes(t.id));

  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
          <CalendarDays className="size-3.5 text-muted-foreground" />
          {canEdit ? (
            <input type="date" value={entry.date} onChange={(e) => onDate(e.target.value)} className="rounded-md border border-tint/10 bg-tint/5 px-1.5 py-0.5 text-xs text-foreground outline-none focus:border-tint/30" />
          ) : (
            entry.date ? formatThaiDateShort(entry.date) : "—"
          )}
        </span>
        <div className="flex items-center gap-2">
          <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]", hasCard ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200" : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200")}>
            <CircleDot className="size-3" /> {hasCard ? `เขียนการ์ดแล้ว (${linked.length})` : "ยังไม่เขียนการ์ด"}
          </span>
          {canEdit && (
            <button type="button" onClick={onDelete} className="rounded p-1 text-muted-foreground transition hover:text-red-600 dark:hover:text-red-400" aria-label="ลบ"><Trash2 className="size-4" /></button>
          )}
        </div>
      </div>

      {canEdit ? (
        <Textarea value={text} onChange={(e) => setText(e.target.value)} onBlur={() => { if (text !== entry.text) onText(text); }} rows={2} placeholder="รายละเอียด feedback…" disabled={pending} className="mb-3" />
      ) : (
        entry.text && <p className="mb-3 whitespace-pre-wrap text-sm text-foreground/90">{entry.text}</p>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-tint/10 bg-tint/[0.02] p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">เช็คลิสต์</span>
            {ck.total > 0 && <span className="tabular-nums text-muted-foreground">{ck.done}/{ck.total}</span>}
          </div>
          <ChecklistEditor items={entry.checklist} onChange={onChecklist} canEdit={canEdit} disabled={pending} addPlaceholder="เพิ่มสิ่งที่ต้องทำจาก feedback นี้…" />
        </div>
        <div className="rounded-lg border border-tint/10 bg-tint/[0.02] p-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Link2 className="size-3.5" /> การ์ดที่เกี่ยวข้อง</div>
          {linked.length > 0 ? (
            <ul className="mb-2 space-y-1">
              {linked.map((t) => (
                <li key={t.id}>
                  <Link href={taskHref(t.id, slug)} className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-foreground transition hover:bg-tint/5">
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
                    <span className="truncate">{t.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-2 text-[11px] text-muted-foreground">ยังไม่ผูกการ์ด</p>
          )}
          {canEdit && <TaskLinkPicker tasks={tasks} value={entry.linkedTaskIds} onChange={onLinks} />}
        </div>
      </div>
    </div>
  );
}

// Compact in-flow dropdown to link existing project task cards.
function TaskLinkPicker({ tasks, value, onChange }: { tasks: FeedbackTaskRef[]; value: string[]; onChange: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const btnRef = useRef<HTMLButtonElement>(null);
  const sel = new Set(value);

  const needle = q.trim().toLowerCase();
  const filtered = needle
    ? tasks.filter((t) => t.title.toLowerCase().includes(needle) || (t.code ?? "").toLowerCase().includes(needle) || String(t.number).includes(needle))
    : tasks;
  const toggle = (id: string) => (sel.has(id) ? onChange(value.filter((v) => v !== id)) : onChange([...value, id]));

  return (
    <div className="relative">
      <button ref={btnRef} type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-md border border-tint/10 bg-tint/5 px-2.5 py-1.5 text-left text-xs text-muted-foreground transition hover:bg-tint/10">
        <Plus className="size-3.5" /> <span className="flex-1">ผูกการ์ดที่มีอยู่</span>
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
      </button>
      <AnchoredDropdown anchorRef={btnRef} open={open} onClose={() => setOpen(false)} className="p-1.5">
        <div className="mb-1 flex items-center gap-2 rounded-md border border-tint/10 bg-tint/5 px-2">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา code / ชื่องาน" autoFocus className="w-full min-w-0 bg-transparent py-1.5 text-xs outline-none placeholder:text-muted-foreground" />
        </div>
        <div className="max-h-56 space-y-px overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="py-4 text-center text-[11px] text-muted-foreground">ไม่พบงาน</p>
          ) : (
            filtered.map((t) => {
              const on = sel.has(t.id);
              return (
                <button key={t.id} type="button" onClick={() => toggle(t.id)} className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition", on ? "bg-emerald-500/10 text-foreground" : "text-muted-foreground hover:bg-tint/5")}>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  {on ? <Check className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" /> : <span className="size-3.5 shrink-0 rounded border border-tint/15" />}
                </button>
              );
            })
          )}
        </div>
      </AnchoredDropdown>
    </div>
  );
}
