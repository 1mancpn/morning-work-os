"use client";

import { useState, useRef } from "react";
import { Plus, X, Check, UserPlus } from "lucide-react";
import { AnchoredDropdown } from "@/components/anchored-dropdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type ChecklistMember = { id: string; name: string | null; image: string | null };
export type ChecklistReviewer = { id: string; name: string | null; image: string | null; done: boolean };
export type ChecklistItem = { id: string; text: string; done: boolean; reviewers: ChecklistReviewer[] };

export function parseChecklist(value: unknown): ChecklistItem[] {
  if (!value) return [];
  let a = value;
  if (typeof value === "string") { try { a = JSON.parse(value); } catch { return []; } }
  if (!Array.isArray(a)) return [];
  return a
    .filter((x) => x && typeof x.text === "string")
    .map((x) => ({
      id: String(x.id ?? crypto.randomUUID()),
      text: x.text as string,
      done: !!x.done,
      reviewers: Array.isArray(x.reviewers)
        ? x.reviewers
            .filter((r: unknown): r is { id: string } => !!r && typeof (r as { id: unknown }).id === "string")
            .map((r: { id: string; name?: string | null; image?: string | null; done?: boolean }) => ({ id: r.id, name: r.name ?? null, image: r.image ?? null, done: !!r.done }))
        : [],
    }));
}

// An item passes when it has reviewers AND all of them ticked; otherwise the simple `done` flag.
export const isItemPassed = (i: ChecklistItem) => (i.reviewers.length ? i.reviewers.every((r) => r.done) : i.done);
export const checklistProgress = (items: ChecklistItem[]) => {
  const done = items.filter(isItemPassed).length;
  return { done, total: items.length, pct: items.length ? Math.round((done / items.length) * 100) : 0 };
};

// Controlled checklist with optional per-item reviewers (each ticks their own; item passes when all ticked).
export function ChecklistEditor({
  items,
  onChange,
  canEdit,
  members = [],
  currentUserId,
  canOverride = false,
  addPlaceholder = "เพิ่มรายการเช็คลิสต์…",
  disabled = false,
}: {
  items: ChecklistItem[];
  onChange: (next: ChecklistItem[]) => void;
  canEdit: boolean;
  members?: ChecklistMember[];
  currentUserId?: string;
  canOverride?: boolean;
  addPlaceholder?: string;
  disabled?: boolean;
}) {
  const [newText, setNewText] = useState("");
  const [pickerFor, setPickerFor] = useState<string | null>(null);

  const update = (id: string, fn: (i: ChecklistItem) => ChecklistItem) => onChange(items.map((i) => (i.id === id ? fn(i) : i)));
  const toggleSimple = (id: string) => update(id, (i) => ({ ...i, done: !i.done }));
  const remove = (id: string) => onChange(items.filter((i) => i.id !== id));
  const add = () => {
    if (!newText.trim()) return;
    onChange([...items, { id: crypto.randomUUID(), text: newText.trim(), done: false, reviewers: [] }]);
    setNewText("");
  };
  const addReviewer = (itemId: string, m: ChecklistMember) => {
    update(itemId, (i) => (i.reviewers.some((r) => r.id === m.id) ? i : { ...i, reviewers: [...i.reviewers, { id: m.id, name: m.name, image: m.image, done: false }] }));
    setPickerFor(null);
  };
  const removeReviewer = (itemId: string, rid: string) => update(itemId, (i) => ({ ...i, reviewers: i.reviewers.filter((r) => r.id !== rid) }));
  const toggleReviewer = (itemId: string, rid: string) => update(itemId, (i) => ({ ...i, reviewers: i.reviewers.map((r) => (r.id === rid ? { ...r, done: !r.done } : r)) }));
  // Only the responsible person may tick their own box — no ticking on someone's
  // behalf, not even admins/owners (they can still remove a stuck reviewer instead).
  const canTick = (rid: string) => rid === currentUserId;

  return (
    <div className="space-y-2">
      {items.map((i) => {
        const passed = isItemPassed(i);
        const hasReviewers = i.reviewers.length > 0;
        const checkedN = i.reviewers.filter((r) => r.done).length;
        return (
          <div key={i.id} className={cn("group rounded-lg border px-3 py-2.5 transition", passed ? "border-emerald-500/30 bg-emerald-500/[0.06]" : "border-tint/10 bg-tint/[0.02]")}>
            <div className="flex items-start gap-2.5">
              {hasReviewers ? (
                <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold tabular-nums", passed ? "border-emerald-400 bg-emerald-500/30 text-emerald-700 dark:text-emerald-200" : "border-tint/20 text-muted-foreground")}>
                  {passed ? <Check className="size-3.5" /> : checkedN}
                </span>
              ) : (
                <button type="button" onClick={() => canEdit && toggleSimple(i.id)} disabled={!canEdit || disabled} className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border transition", i.done ? "border-emerald-400 bg-emerald-500/30 text-emerald-700 dark:text-emerald-200" : "border-tint/20 hover:border-tint/40")}>
                  {i.done && <Check className="size-3.5" />}
                </button>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <span className={cn("text-sm leading-5", passed ? "text-muted-foreground" : "text-foreground")}>{i.text}</span>
                  {canEdit && (
                    <button type="button" onClick={() => remove(i.id)} className="shrink-0 text-muted-foreground opacity-0 transition hover:text-red-600 dark:text-red-400 group-hover:opacity-100" aria-label="ลบ">
                      <X className="size-4" />
                    </button>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {i.reviewers.map((r) => (
                    <span key={r.id} className={cn("inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-1.5 text-[11px]", r.done ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200" : "border-tint/10 bg-tint/[0.04] text-muted-foreground")}>
                      <button
                        type="button"
                        onClick={() => canTick(r.id) && toggleReviewer(i.id, r.id)}
                        disabled={!canTick(r.id) || disabled}
                        title={canTick(r.id) ? (r.done ? "ยกเลิกการตรวจ" : "ทำเครื่องหมายว่าตรวจแล้ว") : "เฉพาะผู้รับผิดชอบเท่านั้นที่ติ๊กได้"}
                        className={cn("flex size-4 items-center justify-center rounded-full border transition", r.done ? "border-emerald-400 bg-emerald-500/40 text-white" : "border-tint/25", canTick(r.id) ? "hover:border-tint/50" : "cursor-default opacity-80")}
                      >
                        {r.done && <Check className="size-2.5" />}
                      </button>
                      <Avatar className="size-4">
                        {r.image && <AvatarImage src={r.image} />}
                        <AvatarFallback className="bg-muted text-[8px]">{r.name?.[0] ?? "?"}</AvatarFallback>
                      </Avatar>
                      <span className="max-w-[120px] truncate">{r.name ?? "—"}</span>
                      {canEdit && (
                        <button type="button" onClick={() => removeReviewer(i.id, r.id)} className="text-muted-foreground hover:text-red-600 dark:text-red-400" aria-label="ลบผู้รับผิดชอบ">
                          <X className="size-3" />
                        </button>
                      )}
                    </span>
                  ))}
                  {canEdit && (
                    <ReviewerPicker open={pickerFor === i.id} onOpen={() => setPickerFor(pickerFor === i.id ? null : i.id)} members={members.filter((m) => !i.reviewers.some((r) => r.id === m.id))} onPick={(m) => addReviewer(i.id, m)} />
                  )}
                  {hasReviewers && <span className="text-[10px] text-muted-foreground">ตรวจแล้ว {checkedN}/{i.reviewers.length}</span>}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {canEdit && (
        <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex items-center gap-2">
          <Input value={newText} onChange={(e) => setNewText(e.target.value)} placeholder={addPlaceholder} className="h-9 min-w-0 flex-1" />
          <Button type="submit" size="sm" className="ml-auto shrink-0 gap-1" disabled={disabled || !newText.trim()}>
            <Plus className="size-4" /> เพิ่ม
          </Button>
        </form>
      )}
    </div>
  );
}

function ReviewerPicker({ open, onOpen, members, onPick }: { open: boolean; onOpen: () => void; members: ChecklistMember[]; onPick: (m: ChecklistMember) => void }) {
  const btnRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="relative">
      <button ref={btnRef} type="button" onClick={onOpen} className="inline-flex items-center gap-1 rounded-full border border-dashed border-sky-400/30 bg-sky-500/5 px-2 py-0.5 text-[11px] text-sky-700 dark:text-sky-200/80 transition hover:border-sky-400/50 hover:bg-sky-500/10 hover:text-sky-700 dark:text-sky-100">
        <UserPlus className="size-3" /> เพิ่มผู้รับผิดชอบ
      </button>
      <AnchoredDropdown anchorRef={btnRef} open={open} onClose={onOpen} className="p-1">
        {members.length === 0 ? (
          <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">ไม่มีสมาชิกให้เลือกเพิ่ม</p>
        ) : (
          members.map((m) => (
            <button key={m.id} type="button" onClick={() => onPick(m)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-foreground transition hover:bg-tint/10">
              <Avatar className="size-5">
                {m.image && <AvatarImage src={m.image} />}
                <AvatarFallback className="bg-muted text-[9px]">{m.name?.[0] ?? "?"}</AvatarFallback>
              </Avatar>
              <span className="truncate">{m.name ?? "—"}</span>
            </button>
          ))
        )}
      </AnchoredDropdown>
    </div>
  );
}
