"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RecruitStatus } from "@prisma/client";
import { Pencil, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { UserPicker } from "@/components/content/content-inline";
import { updateRecruitField } from "@/lib/actions/recruit";
import { STATUS_META, STATUS_ORDER, SOURCE_ORDER, SOURCE_LABEL, sourceDot } from "@/lib/recruit/meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type UserLite = { id: string; name: string | null; email: string; image: string | null };

function useSaver(id: string, field: string) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const save = (value: unknown, onErr?: () => void) =>
    start(async () => {
      try { await updateRecruitField(id, field, value); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); onErr?.(); }
    });
  return { save, pending };
}

export function InlineText({ id, field, value, placeholder, big, numeric }: { id: string; field: string; value: string | null; placeholder?: string; big?: boolean; numeric?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(value ?? "");
  const { save, pending } = useSaver(id, field);
  const commit = () => { setEditing(false); if (v.trim() !== (value ?? "")) save(v.trim() || null); };
  if (editing) {
    return (
      <Input autoFocus value={v} disabled={pending} inputMode={numeric ? "numeric" : undefined}
        onChange={(e) => setV(numeric ? e.target.value.replace(/[^0-9]/g, "") : e.target.value)}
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

export function InlineTextarea({ id, field, value, placeholder, rows = 3 }: { id: string; field: string; value: string | null; placeholder?: string; rows?: number }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(value ?? "");
  const { save, pending } = useSaver(id, field);
  const commit = () => { setEditing(false); if (v.trim() !== (value ?? "")) save(v.trim() || null); };
  if (editing) {
    return (
      <div className="space-y-1">
        <Textarea autoFocus value={v} rows={rows} disabled={pending} onChange={(e) => setV(e.target.value)}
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

export function InlineStatus({ id, value }: { id: string; value: RecruitStatus }) {
  const { save } = useSaver(id, "status");
  return (
    <Select value={value} onValueChange={(v) => save(v)}>
      <SelectTrigger className="h-8 w-full"><SelectValue /></SelectTrigger>
      <SelectContent>
        {STATUS_ORDER.map((s) => <SelectItem key={s} value={s}><span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", STATUS_META[s].dot)} /> {STATUS_META[s].label}</span></SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function InlineSource({ id, value }: { id: string; value: string }) {
  const { save } = useSaver(id, "source");
  return (
    <Select value={value} onValueChange={(v) => save(v)}>
      <SelectTrigger className="h-8 w-full"><SelectValue /></SelectTrigger>
      <SelectContent>
        {SOURCE_ORDER.map((s) => <SelectItem key={s} value={s}><span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", sourceDot(s))} /> {SOURCE_LABEL[s]}</span></SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function InlineDate({ id, field, value }: { id: string; field: string; value: string | null }) {
  const { save } = useSaver(id, field);
  return <DateTimePicker value={value ? new Date(value) : null} onChange={(d) => save(d ? d.toISOString() : null)} placeholder="เลือกวันเวลา" />;
}

export function InlineUser({ id, field, value, users }: { id: string; field: string; value: string | null; users: UserLite[] }) {
  const { save, pending } = useSaver(id, field);
  return <UserPicker value={value} onChange={(uid) => save(uid)} users={users} disabled={pending} />;
}
