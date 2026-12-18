"use client";

import { useState, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SupportStatus } from "@prisma/client";
import { Plus, List, KanbanSquare, X, AlertTriangle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ViewSwitcher } from "@/components/common/view-switcher";
import { SearchInput } from "@/components/common/search-input";
import { StatusBadge } from "@/components/common/status-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { KanbanBoard } from "@/components/common/kanban-board";
import { CaseDialog, type SupportCaseRow, type UserLite, type CustomerLite } from "@/components/crm/support/case-dialog";
import { setCaseStatus } from "@/lib/actions/crm-support";
import {
  SUPPORT_STATUS_META,
  SUPPORT_STATUS_ORDER,
  SUPPORT_PRIORITY_META,
  SUPPORT_PRIORITY_ORDER,
  supportCategoryLabel,
} from "@/lib/crm/crm-meta";
import { formatThaiDateShort, formatTime, cn } from "@/lib/utils";
import { toast } from "sonner";

type ViewMode = "list" | "kanban";
const VIEWS = [
  { key: "kanban" as const, label: "Kanban", icon: KanbanSquare },
  { key: "list" as const, label: "ลิสต์", icon: List },
];
const VIEW_KEYS: ViewMode[] = ["list", "kanban"];

// SLA indicator: เกิน SLA (แดง) ถ้า breached หรือเลย deadline แล้วยังไม่ตอบ/ยังไม่แก้; ไม่งั้นโชว์เวลา due ถัดไป
type SlaInfo = { breached: boolean; label: string };
function slaInfo(c: SupportCaseRow): SlaInfo | null {
  if (c.status === "RESOLVED" || c.status === "CLOSED") return null;
  const now = Date.now();
  const frDue = c.firstResponseDue ? new Date(c.firstResponseDue).getTime() : null;
  const reDue = c.resolutionDue ? new Date(c.resolutionDue).getTime() : null;
  const frOverdue = frDue != null && !c.firstRespondedAt && now > frDue;
  const reOverdue = reDue != null && !c.resolvedAt && now > reDue;
  if (c.slaBreached || frOverdue || reOverdue) return { breached: true, label: "เกิน SLA" };
  if (frDue != null && !c.firstRespondedAt) return { breached: false, label: `ตอบภายใน ${formatThaiDateShort(c.firstResponseDue!)} ${formatTime(c.firstResponseDue!)}` };
  if (reDue != null && !c.resolvedAt) return { breached: false, label: `แก้ภายใน ${formatThaiDateShort(c.resolutionDue!)} ${formatTime(c.resolutionDue!)}` };
  return null;
}

function SlaPill({ info }: { info: SlaInfo }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px]",
      info.breached
        ? "bg-rose-500/10 text-rose-600 dark:text-rose-300"
        : "bg-tint/10 text-muted-foreground",
    )}>
      {info.breached ? <AlertTriangle className="size-3" /> : <Clock className="size-3" />} {info.label}
    </span>
  );
}

export function SupportManager({
  cases,
  customers,
  users,
  initialView,
}: {
  cases: SupportCaseRow[];
  customers: CustomerLite[];
  users: UserLite[];
  initialView?: string;
}) {
  const [view, setView] = useState<ViewMode>(VIEW_KEYS.includes(initialView as ViewMode) ? (initialView as ViewMode) : "kanban");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [q, setQ] = useState("");

  const [editing, setEditing] = useState<SupportCaseRow | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  // mirror rows เพื่อให้ kanban ลากการ์ดแบบ optimistic
  const [rows, setRows] = useState(cases);
  const [synced, setSynced] = useState(cases);
  if (synced !== cases) { setSynced(cases); setRows(cases); }

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((c) =>
      (priorityFilter === "ALL" || c.priority === priorityFilter) &&
      (!term ||
        [c.subject, c.description, c.customer?.name]
          .some((f) => typeof f === "string" && f.toLowerCase().includes(term))),
    );
  }, [rows, priorityFilter, q]);

  const hasFilter = priorityFilter !== "ALL" || q.trim().length > 0;

  const openEdit = (c: SupportCaseRow) => { setEditing(c); setOpen(true); };
  const openNew = () => { setEditing(null); setOpen(true); };

  const moveStatus = (id: string, status: SupportStatus) => {
    const c = rows.find((x) => x.id === id);
    if (!c || c.status === status) return;
    const prev = c.status;
    setRows((rs) => rs.map((x) => (x.id === id ? { ...x, status } : x)));
    start(async () => {
      try {
        await setCaseStatus(id, status);
        toast.success(`ย้ายไป "${SUPPORT_STATUS_META[status].label}"`);
        router.refresh();
      } catch (e) {
        setRows((rs) => rs.map((x) => (x.id === id ? { ...x, status: prev } : x)));
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const renderCard = (c: SupportCaseRow) => {
    const sla = slaInfo(c);
    return (
      <button type="button" onClick={() => openEdit(c)} className="block w-full text-left">
        <div className="flex items-start justify-between gap-2">
          <div className="line-clamp-2 text-xs font-medium text-foreground">{c.subject}</div>
          <StatusBadge meta={SUPPORT_PRIORITY_META[c.priority]} className="shrink-0 text-[10px]" />
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">{supportCategoryLabel(c.category)}{c.customer ? ` · ${c.customer.name}` : ""}</div>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          {sla ? <SlaPill info={sla} /> : <span />}
          {c.assignee && <UserAvatar user={c.assignee} />}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ViewSwitcher options={VIEWS} value={view} onChange={setView} />
        <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเคส…" />
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger size="sm" className="h-8 bg-tint/5 text-xs"><SelectValue placeholder="ทุกความสำคัญ" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">ทุกความสำคัญ</SelectItem>
            {SUPPORT_PRIORITY_ORDER.map((s) => <SelectItem key={s} value={s}><span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", SUPPORT_PRIORITY_META[s].dot)} /> {SUPPORT_PRIORITY_META[s].label}</span></SelectItem>)}
          </SelectContent>
        </Select>
        {hasFilter && <button type="button" onClick={() => { setPriorityFilter("ALL"); setQ(""); }} className="inline-flex items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground hover:text-foreground"><X className="size-3.5" /> ล้าง</button>}
        <span className="text-xs text-muted-foreground">{filtered.length} เคส</span>
        <Button type="button" size="sm" className="ml-auto gap-1.5" onClick={openNew}><Plus className="size-4" /> เพิ่มเคส</Button>
      </div>

      {view === "kanban" && (
        <KanbanBoard
          columns={SUPPORT_STATUS_ORDER}
          items={filtered}
          getId={(c) => c.id}
          getStatus={(c) => c.status}
          columnMeta={(s) => ({ label: SUPPORT_STATUS_META[s].label, dot: SUPPORT_STATUS_META[s].dot })}
          onMove={moveStatus}
          renderCard={renderCard}
        />
      )}

      {view === "list" && (
        <div className="overflow-x-auto rounded-xl border border-tint/10 bg-card/60">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-tint/10 text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">หัวข้อ</th>
                <th className="px-3 py-2 font-medium">หมวด</th>
                <th className="px-3 py-2 font-medium">ลูกค้า</th>
                <th className="px-3 py-2 font-medium">ความสำคัญ</th>
                <th className="px-3 py-2 font-medium">สถานะ</th>
                <th className="px-3 py-2 font-medium">SLA</th>
                <th className="px-3 py-2 font-medium">ผู้รับผิดชอบ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const sla = slaInfo(c);
                return (
                  <tr key={c.id} onClick={() => openEdit(c)} className="cursor-pointer border-b border-tint/10 last:border-0 hover:bg-tint/[0.04]">
                    <td className="max-w-[260px] px-3 py-2"><span className="line-clamp-1 font-medium text-foreground">{c.subject}</span></td>
                    <td className="px-3 py-2 text-muted-foreground">{supportCategoryLabel(c.category)}</td>
                    <td className="px-3 py-2 text-muted-foreground">{c.customer?.name ?? "—"}</td>
                    <td className="px-3 py-2"><StatusBadge meta={SUPPORT_PRIORITY_META[c.priority]} className="text-[10px]" /></td>
                    <td className="px-3 py-2"><StatusBadge meta={SUPPORT_STATUS_META[c.status]} className="text-[10px]" /></td>
                    <td className="px-3 py-2">{sla ? <SlaPill info={sla} /> : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-3 py-2">{c.assignee ? <span className="inline-flex items-center gap-1.5"><UserAvatar user={c.assignee} /> <span className="text-muted-foreground">{c.assignee.name ?? c.assignee.email}</span></span> : <span className="text-muted-foreground">—</span>}</td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">— ไม่มีเคส —</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <CaseDialog open={open} onOpenChange={setOpen} editing={editing} customers={customers} users={users} pending={pending} start={start} onDone={() => { setOpen(false); router.refresh(); }} />
    </div>
  );
}
