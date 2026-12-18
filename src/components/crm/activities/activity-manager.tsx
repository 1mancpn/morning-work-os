"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X, CalendarDays, Building2, Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchInput } from "@/components/common/search-input";
import { StatusBadge } from "@/components/common/status-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { ActivityDialog, type ActivityRow, type UserLite, type CustomerLite, type DealLite } from "@/components/crm/activities/activity-dialog";
import { toggleActivityDone } from "@/lib/actions/crm-activities";
import { ACTIVITY_LABEL, activityLabel } from "@/lib/crm/crm-meta";
import { formatThaiDateShort, formatTime, cn } from "@/lib/utils";
import { toast } from "sonner";

const ACTIVITY_META: Record<string, { label: string; cls: string }> = {
  CALL: { label: "โทร", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300" },
  MEETING: { label: "ประชุม/นัด", cls: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300" },
  TASK: { label: "งานที่ต้องทำ", cls: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300" },
  NOTE: { label: "บันทึก", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground" },
  EMAIL: { label: "อีเมล", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
};
const metaFor = (type: string) => ACTIVITY_META[type] ?? { label: activityLabel(type), cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground" };

export function ActivityManager({
  activities,
  customers,
  deals,
  users,
}: {
  activities: ActivityRow[];
  customers: CustomerLite[];
  deals: DealLite[];
  users: UserLite[];
  initialView?: string; // คงไว้เพื่อความเข้ากันได้ (ไม่ใช้แล้ว — ปฏิทินย้ายไป /calendar)
}) {
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [q, setQ] = useState("");

  const [editing, setEditing] = useState<ActivityRow | null>(null);
  const [presetDate, setPresetDate] = useState<Date | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return activities.filter((a) =>
      (typeFilter === "ALL" || a.type === typeFilter) &&
      (!term ||
        [a.subject, a.body, a.customer?.name, a.deal?.title]
          .some((f) => typeof f === "string" && f.toLowerCase().includes(term))),
    );
  }, [activities, typeFilter, q]);

  const hasFilter = typeFilter !== "ALL" || q.trim().length > 0;

  const openEdit = (a: ActivityRow) => { setEditing(a); setPresetDate(null); setOpen(true); };
  const openNew = (d?: Date) => { setEditing(null); setPresetDate(d ?? null); setOpen(true); };

  const toggleDone = (a: ActivityRow, done: boolean) => {
    start(async () => {
      try {
        await toggleActivityDone(a.id, done);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const pendingItems = filtered.filter((a) => !a.done);
  const doneItems = filtered.filter((a) => a.done);

  const renderRow = (a: ActivityRow) => {
    const meta = metaFor(a.type);
    return (
      <div key={a.id} className="flex items-center gap-3 border-b border-tint/10 px-3 py-2 last:border-0 hover:bg-tint/[0.04]">
        <Checkbox checked={a.done} onCheckedChange={(v) => toggleDone(a, v === true)} disabled={pending} className="shrink-0" />
        <button type="button" onClick={() => openEdit(a)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <StatusBadge meta={meta} className="shrink-0 text-[10px]" />
          <span className={cn("truncate text-xs font-medium text-foreground", a.done && "text-muted-foreground line-through")}>{a.subject}</span>
          {a.customer && <span className="hidden shrink-0 items-center gap-1 rounded bg-tint/10 px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline-flex"><Building2 className="size-3" /> {a.customer.name}</span>}
          {a.deal && <span className="hidden shrink-0 items-center gap-1 rounded bg-tint/10 px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline-flex"><Handshake className="size-3" /> {a.deal.title}</span>}
        </button>
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{a.dueAt ? `${formatThaiDateShort(a.dueAt)} ${formatTime(a.dueAt)}` : "—"}</span>
        {a.assignee && <UserAvatar user={a.assignee} />}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="ค้นหากิจกรรม…" />
        <div className="inline-flex rounded-lg border border-tint/10 bg-tint/[0.02] p-0.5">
          <button type="button" onClick={() => setTypeFilter("ALL")} className={cn("rounded-md px-2 py-1 text-xs transition", typeFilter === "ALL" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>ทั้งหมด</button>
          {Object.keys(ACTIVITY_LABEL).map((t) => (
            <button key={t} type="button" onClick={() => setTypeFilter(t)} className={cn("rounded-md px-2 py-1 text-xs transition", typeFilter === t ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>{ACTIVITY_LABEL[t]}</button>
          ))}
        </div>
        {hasFilter && <button type="button" onClick={() => { setTypeFilter("ALL"); setQ(""); }} className="inline-flex items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground hover:text-foreground"><X className="size-3.5" /> ล้าง</button>}
        <span className="text-xs text-muted-foreground">{filtered.length} กิจกรรม</span>
        <Button type="button" size="sm" className="ml-auto gap-1.5" onClick={() => openNew()}><Plus className="size-4" /> เพิ่มกิจกรรม</Button>
      </div>

      <Link href="/calendar" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <CalendarDays className="size-3.5" /> ดูกิจกรรมแบบปฏิทินได้ที่ปฏิทินรวม
      </Link>

      <div className="space-y-4">
        <div className="rounded-xl border border-tint/10 bg-card/60">
          <div className="border-b border-tint/10 px-3 py-2 text-xs font-semibold text-foreground">ที่ต้องทำ ({pendingItems.length})</div>
          {pendingItems.length ? pendingItems.map(renderRow) : <div className="px-3 py-8 text-center text-xs text-muted-foreground">— ไม่มีกิจกรรมค้าง —</div>}
        </div>
        {doneItems.length > 0 && (
          <div className="rounded-xl border border-tint/10 bg-card/60">
            <div className="border-b border-tint/10 px-3 py-2 text-xs font-semibold text-muted-foreground">เสร็จแล้ว ({doneItems.length})</div>
            {doneItems.map(renderRow)}
          </div>
        )}
      </div>

      <ActivityDialog open={open} onOpenChange={setOpen} editing={editing} presetDate={presetDate} customers={customers} deals={deals} users={users} pending={pending} start={start} onDone={() => { setOpen(false); router.refresh(); }} />
    </div>
  );
}
