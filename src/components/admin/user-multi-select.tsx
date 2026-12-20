"use client";

import { useMemo, useRef, useState } from "react";
import { Check, Search, ChevronDown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AnchoredDropdown } from "@/components/common/anchored-dropdown";
import { cn } from "@/lib/utils";

type UserOption = { id: string; name: string | null; email: string; image?: string | null; position?: string | null };

export function UserMultiSelect({
  users,
  value,
  onChange,
  emptyLabel = "ไม่มีผู้ใช้",
  collapsible = false,
  placeholder = "เลือกผู้รับผิดชอบ",
  // Which field of each user is stored in `value` — ids (default) or emails (e.g. gcal invitees).
  valueKey = "id",
  // Show "เลือกทั้งหมด / ล้าง" controls + a count above the list.
  selectAll = false,
}: {
  users: UserOption[];
  value: string[];
  onChange: (vals: string[]) => void;
  emptyLabel?: string;
  // When true, render a click-to-open dropdown (trigger + panel) instead of an always-open list.
  collapsible?: boolean;
  placeholder?: string;
  valueKey?: "id" | "email";
  selectAll?: boolean;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(!collapsible);
  const btnRef = useRef<HTMLButtonElement>(null);
  const selected = new Set(value);
  const keyOf = (u: UserOption) => (valueKey === "email" ? u.email : u.id);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return users;
    return users.filter(
      (u) =>
        (u.name ?? "").toLowerCase().includes(needle) ||
        u.email.toLowerCase().includes(needle) ||
        (u.position ?? "").toLowerCase().includes(needle),
    );
  }, [users, q]);

  // Selected people float to the top.
  const ordered = [...filtered].sort((a, b) => Number(selected.has(keyOf(b))) - Number(selected.has(keyOf(a))));
  const selectedUsers = users.filter((u) => selected.has(keyOf(u)));

  const toggle = (k: string) => {
    if (selected.has(k)) onChange(value.filter((v) => v !== k));
    else onChange([...value, k]);
  };

  const body = (
    <div className="space-y-2">
      <div className="flex items-center gap-2 rounded-md border border-tint/10 bg-tint/5 px-2.5 transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[1px] focus-within:ring-ring/25">
        <Search className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ค้นหาชื่อ / อีเมล"
          autoFocus={collapsible}
          className="w-full min-w-0 bg-transparent py-1.5 text-[13px] outline-none placeholder:text-muted-foreground"
        />
        {value.length > 0 && <span className="shrink-0 text-[11px] text-muted-foreground">{value.length}</span>}
      </div>

      {selectAll && (
        <div className="flex items-center justify-between px-0.5 text-[11px] text-muted-foreground">
          <span>{value.length} / {users.length} เลือกแล้ว</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => onChange(users.map(keyOf))} className="font-medium text-emerald-600 transition hover:text-emerald-700 dark:text-emerald-300">เลือกทั้งหมด</button>
            {value.length > 0 && <button type="button" onClick={() => onChange([])} className="font-medium text-red-600 transition hover:text-red-700 dark:text-red-300">ล้าง</button>}
          </div>
        </div>
      )}

      <div className="max-h-52 space-y-px overflow-y-auto rounded-md border border-tint/10 bg-tint/[0.02] p-1">
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">{emptyLabel}</p>
        ) : (
          ordered.map((u) => {
            const on = selected.has(keyOf(u));
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => toggle(keyOf(u))}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition",
                  on ? "bg-emerald-500/10 text-foreground" : "text-muted-foreground hover:bg-tint/5",
                )}
              >
                <Avatar className="size-6 shrink-0">
                  {u.image && <AvatarImage src={u.image} />}
                  <AvatarFallback className="bg-muted text-[9px]">{u.name?.[0] ?? "?"}</AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1 truncate">
                  {u.name ?? u.email}
                  {u.name && <span className="ml-1.5 text-[11px] text-muted-foreground">{u.position ?? u.email}</span>}
                </span>
                {on ? (
                  <Check className="size-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
                ) : (
                  <span className="size-4 shrink-0 rounded border border-tint/15" />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  if (!collapsible) return body;

  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 rounded-md border border-tint/10 bg-tint/5 px-2.5 py-2 text-left text-[13px] transition hover:bg-tint/10"
      >
        {selectedUsers.length === 0 ? (
          <span className="flex-1 text-muted-foreground">{placeholder}</span>
        ) : (
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="flex -space-x-1.5">
              {selectedUsers.slice(0, 5).map((u) => (
                <Avatar key={u.id} className="size-6 border border-background">
                  {u.image && <AvatarImage src={u.image} />}
                  <AvatarFallback className="bg-muted text-[9px]">{u.name?.[0] ?? "?"}</AvatarFallback>
                </Avatar>
              ))}
            </span>
            <span className="truncate text-foreground">
              {selectedUsers.length === 1 ? (selectedUsers[0].name ?? selectedUsers[0].email) : `${selectedUsers.length} คน`}
            </span>
          </span>
        )}
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      <AnchoredDropdown anchorRef={btnRef} open={open} onClose={() => setOpen(false)} maxWidth={520} className="p-1.5">
        {body}
      </AnchoredDropdown>
    </div>
  );
}
