"use client";

import { useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnchoredDropdown } from "@/components/common/anchored-dropdown";
import type { ChannelPlatform, ContentStatus } from "@prisma/client";
import { Pencil, Check, X, ChevronDown, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { PlatformIcon } from "@/components/content/platform-icon";
import { updateContentField } from "@/lib/actions/content";
import { STATUS_META, STATUS_ORDER, PLATFORM_LABEL } from "@/lib/content/meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type ChannelLite = { id: string; name: string; platform: ChannelPlatform };
type PagePick = { id: string; name: string; channels: ChannelLite[] };
type UserLite = { id: string; name: string | null; email: string; image: string | null };

function useSaver(id: string, field: string) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const save = (value: unknown, onErr?: () => void) =>
    start(async () => {
      try { await updateContentField(id, field, value); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); onErr?.(); }
    });
  return { save, pending };
}

export function InlineText({ id, field, value, placeholder, big }: { id: string; field: string; value: string | null; placeholder?: string; big?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(value ?? "");
  const { save, pending } = useSaver(id, field);
  const commit = () => { setEditing(false); if (v.trim() !== (value ?? "")) save(v.trim() || null); };
  if (editing) {
    return (
      <Input autoFocus value={v} disabled={pending}
        onChange={(e) => setV(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } if (e.key === "Escape") { setV(value ?? ""); setEditing(false); } }}
        className={cn(big && "text-lg font-semibold")} />
    );
  }
  return (
    <button type="button" onClick={() => { setV(value ?? ""); setEditing(true); }}
      className={cn("group inline-flex max-w-full items-center gap-1.5 rounded text-left hover:bg-tint/[0.03]", big ? "text-lg font-semibold text-foreground" : "text-sm text-foreground")}>
      <span className={cn("truncate", !value && "text-muted-foreground")}>{value || placeholder || "— คลิกเพื่อแก้ไข —"}</span>
      <Pencil className="size-3 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
    </button>
  );
}

export function InlineTextarea({ id, field, value, placeholder }: { id: string; field: string; value: string | null; placeholder?: string }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(value ?? "");
  const { save, pending } = useSaver(id, field);
  const commit = () => { setEditing(false); if (v.trim() !== (value ?? "")) save(v.trim() || null); };
  if (editing) {
    return (
      <div className="space-y-1">
        <Textarea autoFocus value={v} rows={3} disabled={pending} onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Escape") { setV(value ?? ""); setEditing(false); } }} />
        <div className="flex gap-1">
          <button type="button" onMouseDown={(e) => { e.preventDefault(); commit(); }} className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-600 dark:text-emerald-300"><Check className="size-3" /> บันทึก</button>
          <button type="button" onClick={() => { setV(value ?? ""); setEditing(false); }} className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-muted-foreground"><X className="size-3" /> ยกเลิก</button>
        </div>
      </div>
    );
  }
  return (
    <button type="button" onClick={() => { setV(value ?? ""); setEditing(true); }}
      className="group block w-full rounded text-left text-sm leading-relaxed text-foreground hover:bg-tint/[0.03]">
      {value ? <span className="whitespace-pre-wrap">{value}</span> : <span className="text-muted-foreground">{placeholder || "— คลิกเพื่อเพิ่ม —"}</span>}
      <Pencil className="ml-1 inline size-3 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
    </button>
  );
}

export function InlineStatus({ id, value }: { id: string; value: ContentStatus }) {
  const { save } = useSaver(id, "status");
  return (
    <Select value={value} onValueChange={(v) => save(v)}>
      <SelectTrigger className={cn("h-8 w-auto gap-1.5 border", STATUS_META[value].cls)}><SelectValue /></SelectTrigger>
      <SelectContent>
        {STATUS_ORDER.map((s) => <SelectItem key={s} value={s}><span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", STATUS_META[s].dot)} /> {STATUS_META[s].label}</span></SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function InlineDate({ id, field, value }: { id: string; field: string; value: string | null }) {
  const { save } = useSaver(id, field);
  return <DateTimePicker value={value ? new Date(value) : null} onChange={(d) => save(d ? d.toISOString() : null)} placeholder="เลือกวันเวลา" />;
}

export function InlineChannel({ id, value, pages }: { id: string; value: string | null; pages: PagePick[] }) {
  const { save } = useSaver(id, "channelId");
  return (
    <Select value={value ?? "none"} onValueChange={(v) => save(v === "none" ? null : v)}>
      <SelectTrigger className="h-8 w-full"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="none">— ไม่ระบุ —</SelectItem>
        {pages.flatMap((p) => p.channels.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            <span className="inline-flex items-center gap-1.5"><PlatformIcon platform={c.platform} className="size-3.5" /> {p.name} · {PLATFORM_LABEL[c.platform]}</span>
          </SelectItem>
        )))}
      </SelectContent>
    </Select>
  );
}

function Avatar({ u }: { u: UserLite }) {
  if (u.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={u.image} alt="" className="size-5 shrink-0 rounded-full object-cover" />;
  }
  return <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-tint/10 text-[9px] text-muted-foreground">{(u.name ?? u.email)[0]?.toUpperCase()}</span>;
}

// Searchable single-select user picker. The menu renders in a PORTAL (AnchoredDropdown)
// so it can't be clipped by a parent Dialog's overflow/scroll. Controlled.
export function UserPicker({ value, onChange, users, disabled }: { value: string | null; onChange: (id: string | null) => void; users: UserLite[]; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const btnRef = useRef<HTMLButtonElement>(null);
  const cur = value ? users.find((u) => u.id === value) : null;

  const filtered = q.trim()
    ? users.filter((u) => (u.name ?? "").toLowerCase().includes(q.trim().toLowerCase()) || u.email.toLowerCase().includes(q.trim().toLowerCase()))
    : users;

  const pick = (uid: string | null) => { onChange(uid); setOpen(false); setQ(""); };
  const close = () => { setOpen(false); setQ(""); };

  return (
    <div className="relative">
      <button ref={btnRef} type="button" disabled={disabled} onClick={() => (open ? close() : setOpen(true))} className="flex h-9 w-full items-center gap-2 rounded-md border border-tint/10 bg-tint/5 px-2.5 text-left text-sm transition hover:border-tint/25 disabled:opacity-50">
        {cur ? (
          <>
            <Avatar u={cur} />
            <span className="min-w-0 flex-1 truncate text-foreground">{cur.name ?? cur.email}</span>
          </>
        ) : (
          <span className="flex-1 text-muted-foreground">— ไม่ระบุ —</span>
        )}
        <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition", open && "rotate-180")} />
      </button>
      <AnchoredDropdown anchorRef={btnRef} open={open} onClose={close} className="!overflow-hidden">
        <div className="flex items-center gap-2 border-b border-tint/10 px-2.5">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อ / อีเมล" className="w-full bg-transparent py-2 text-[13px] outline-none placeholder:text-muted-foreground" />
        </div>
        <div className="max-h-64 space-y-px overflow-y-auto overscroll-contain p-1">
          <button type="button" onClick={() => pick(null)} className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition hover:bg-tint/5", !value && "text-emerald-700 dark:text-emerald-200")}>
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-tint/15 text-[10px] text-muted-foreground">—</span>
            <span className="flex-1">ไม่ระบุ</span>
            {!value && <Check className="size-4 text-emerald-600 dark:text-emerald-300" />}
          </button>
          {filtered.length === 0 && <p className="py-4 text-center text-xs text-muted-foreground">ไม่พบผู้ใช้</p>}
          {filtered.map((u) => {
            const on = u.id === value;
            return (
              <button key={u.id} type="button" onClick={() => pick(u.id)} className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition", on ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-200" : "text-muted-foreground hover:bg-tint/5")}>
                <Avatar u={u} />
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate">{u.name ?? u.email}</span>
                  {u.name && <span className="truncate text-[10px] text-muted-foreground">{u.email}</span>}
                </span>
                {on && <Check className="size-4 shrink-0 text-emerald-600 dark:text-emerald-300" />}
              </button>
            );
          })}
        </div>
      </AnchoredDropdown>
    </div>
  );
}

export function InlineUser({ id, field, value, users }: { id: string; field: string; value: string | null; users: UserLite[] }) {
  const { save, pending } = useSaver(id, field);
  return <UserPicker value={value} onChange={(uid) => save(uid)} users={users} disabled={pending} />;
}
