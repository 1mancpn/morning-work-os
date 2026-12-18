"use client";

import { useState, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, List, KanbanSquare, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ViewSwitcher } from "@/components/common/view-switcher";
import { SearchInput } from "@/components/common/search-input";
import { KanbanBoard } from "@/components/common/kanban-board";
import { StatusBadge } from "@/components/common/status-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { EmptyState } from "@/components/common/empty-state";
import { DealDialog, type DealRow, type CustomerLite, type StageLite, type UserLite } from "@/components/crm/deals/deal-dialog";
import { setDealStage } from "@/lib/actions/crm-deals";
import { DEAL_OUTCOME_META } from "@/lib/crm/crm-meta";
import { colorDot } from "@/lib/crm/colors";
import { formatTHB, toNum } from "@/lib/crm/money";
import { formatThaiDateShort, cn } from "@/lib/utils";
import { toast } from "sonner";

type ViewMode = "kanban" | "list";
const VIEWS = [
  { key: "kanban" as const, label: "Kanban", icon: KanbanSquare },
  { key: "list" as const, label: "ลิสต์", icon: List },
];
const VIEW_KEYS: ViewMode[] = ["kanban", "list"];

const OUTCOME_FILTERS = ["ALL", "OPEN", "WON", "LOST"] as const;
const OUTCOME_FILTER_LABEL: Record<string, string> = {
  ALL: "ทุกสถานะ",
  OPEN: DEAL_OUTCOME_META.OPEN.label,
  WON: DEAL_OUTCOME_META.WON.label,
  LOST: DEAL_OUTCOME_META.LOST.label,
};

export function DealManager({
  deals,
  customers,
  stages,
  users,
  initialView,
}: {
  deals: DealRow[];
  customers: CustomerLite[];
  stages: StageLite[];
  users: UserLite[];
  initialView?: string;
}) {
  const router = useRouter();
  const [view, setView] = useState<ViewMode>(VIEW_KEYS.includes(initialView as ViewMode) ? (initialView as ViewMode) : "kanban");
  const [outcomeFilter, setOutcomeFilter] = useState<string>("ALL");
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();

  const stageMap = useMemo(() => new Map(stages.map((s) => [s.id, s])), [stages]);

  // mirror สำหรับลากการ์ดแบบ optimistic
  const [rows, setRows] = useState(deals);
  const [synced, setSynced] = useState(deals);
  if (synced !== deals) { setSynced(deals); setRows(deals); }

  const searched = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((d) => d.title.toLowerCase().includes(term) || d.customer.name.toLowerCase().includes(term));
  }, [rows, q]);

  // Kanban = OPEN เท่านั้น
  const kanbanItems = useMemo(() => searched.filter((d) => d.outcome === "OPEN"), [searched]);
  // List = เคารพ outcome filter
  const listItems = useMemo(
    () => searched.filter((d) => outcomeFilter === "ALL" || d.outcome === outcomeFilter),
    [searched, outcomeFilter],
  );

  // Forecast = ผลรวมของ (มูลค่า * โอกาส%) ของดีลที่ยัง OPEN
  const forecast = useMemo(
    () => searched.filter((d) => d.outcome === "OPEN").reduce((sum, d) => sum + (toNum(d.amount) * toNum(d.probability)) / 100, 0),
    [searched],
  );

  const moveStage = (id: string, stageId: string) => {
    const d = rows.find((x) => x.id === id);
    if (!d || d.stageId === stageId) return;
    const prev = d.stageId;
    const st = stageMap.get(stageId);
    setRows((rs) => rs.map((x) => (x.id === id ? { ...x, stageId, stage: st ? { id: st.id, label: st.label, color: st.color, order: st.order } : x.stage } : x)));
    start(async () => {
      try {
        await setDealStage(id, stageId);
        toast.success(`ย้ายไป "${st?.label ?? ""}"`);
        router.refresh();
      } catch (e) {
        setRows((rs) => rs.map((x) => (x.id === id ? { ...x, stageId: prev } : x)));
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ViewSwitcher options={VIEWS} value={view} onChange={setView} />
        <SearchInput value={q} onChange={setQ} placeholder="ค้นหาดีล / ลูกค้า…" />
        {view === "list" && (
          <Select value={outcomeFilter} onValueChange={setOutcomeFilter}>
            <SelectTrigger size="sm" className="h-8 bg-tint/5 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {OUTCOME_FILTERS.map((o) => <SelectItem key={o} value={o}>{OUTCOME_FILTER_LABEL[o]}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-300" title="ประมาณการรายได้จากดีลที่ยังเปิด (มูลค่า × โอกาสปิด%)">
          <TrendingUp className="size-3.5" /> Forecast {formatTHB(forecast)}
        </span>
        <span className="text-xs text-muted-foreground">{(view === "kanban" ? kanbanItems : listItems).length} รายการ</span>
        <DealDialog
          mode="create"
          customers={customers}
          stages={stages}
          users={users}
          trigger={<Button type="button" size="sm" className="ml-auto gap-1.5"><Plus className="size-4" /> เพิ่มดีล</Button>}
        />
      </div>

      {view === "kanban" ? (
        <KanbanBoard
          columns={stages.map((s) => s.id)}
          items={kanbanItems}
          getId={(d) => d.id}
          getStatus={(d) => d.stageId}
          columnMeta={(sid) => {
            const s = stageMap.get(sid);
            return { label: s?.label ?? "—", dot: colorDot(s?.color ?? "zinc") };
          }}
          onMove={moveStage}
          renderCard={(d) => (
            <DealDialog
              mode="edit"
              initial={d}
              customers={customers}
              stages={stages}
              users={users}
              trigger={
                <button type="button" className="block w-full text-left">
                  <div className="line-clamp-2 pr-3 text-xs text-foreground">{d.title}</div>
                  <div className="mt-0.5 truncate text-[10px] text-muted-foreground">{d.customer.name}</div>
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <span className="text-[11px] font-medium tabular-nums text-foreground">{formatTHB(d.amount)}</span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-[10px] tabular-nums text-muted-foreground">{d.probability}%</span>
                      {d.owner && <UserAvatar user={d.owner} />}
                    </span>
                  </div>
                </button>
              }
            />
          )}
        />
      ) : (
        <DealListView items={listItems} />
      )}

      {pending && <span className="sr-only">กำลังบันทึก</span>}
    </div>
  );
}

const COLS = "sm:grid-cols-[1fr_150px_140px_120px_80px_140px]";

function DealListView({ items }: { items: DealRow[] }) {
  if (items.length === 0) return <EmptyState message="ยังไม่มีดีลในมุมมองนี้" />;
  return (
    <div className="overflow-hidden rounded-xl border border-tint/10">
      <div className={cn("hidden gap-3 border-b border-tint/10 bg-tint/[0.03] px-3 py-2 text-[11px] font-medium text-muted-foreground sm:grid", COLS)}>
        <div>ดีล</div>
        <div>สเตจ</div>
        <div className="text-right">มูลค่า</div>
        <div className="text-right">โอกาส</div>
        <div>ผู้ดูแล</div>
        <div>สถานะ</div>
      </div>
      <div className="divide-y divide-tint/5">
        {items.map((d) => (
          <Link key={d.id} href={`/crm/deals/${d.id}`} className={cn("group grid grid-cols-1 gap-1.5 px-3 py-2.5 transition-colors hover:bg-tint/[0.02] sm:items-center sm:gap-3", COLS)}>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm text-foreground">
                <span className="truncate hover:underline" title={d.title}>{d.title}</span>
              </div>
              <p className="mt-0.5 flex items-center gap-2 truncate text-[11px] text-muted-foreground">
                {d.customer.name}
                {d.expectedClose && <span>· ปิด {formatThaiDateShort(d.expectedClose)}</span>}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className={cn("size-2 shrink-0 rounded-full", colorDot(d.stage.color))} />
              <span className="truncate">{d.stage.label}</span>
            </div>
            <div className="text-right text-sm tabular-nums text-foreground">{formatTHB(d.amount)}</div>
            <div className="text-right text-[11px] tabular-nums text-muted-foreground">{d.probability}%</div>
            <div>{d.owner ? <UserAvatar user={d.owner} /> : <span className="text-[11px] text-muted-foreground">—</span>}</div>
            <div><StatusBadge meta={DEAL_OUTCOME_META[d.outcome]} /></div>
          </Link>
        ))}
      </div>
    </div>
  );
}
