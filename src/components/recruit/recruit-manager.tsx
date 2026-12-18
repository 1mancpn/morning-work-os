"use client";

import { useState, useMemo, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RecruitStatus } from "@prisma/client";
import { Plus, List, KanbanSquare, CalendarDays, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ViewSwitcher } from "@/components/common/view-switcher";
import { SearchInput } from "@/components/common/search-input";
import { RecruitDialog, type Recruit, type UserLite } from "@/components/recruit/recruit-dialog";
import { RecruitListView } from "@/components/recruit/recruit-list-view";
import { RecruitKanbanView } from "@/components/recruit/recruit-kanban-view";
import { RecruitCalendarView } from "@/components/recruit/recruit-calendar-view";
import { setRecruitStatus, deleteRecruit } from "@/lib/actions/recruit";
import { STATUS_META, STATUS_ORDER, SOURCE_ORDER, SOURCE_LABEL, sourceDot } from "@/lib/recruit-meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type { Recruit };

type ViewMode = "list" | "kanban" | "calendar";
const VIEWS = [
  { key: "list" as const, label: "ลิสต์", icon: List },
  { key: "kanban" as const, label: "Kanban", icon: KanbanSquare },
  { key: "calendar" as const, label: "ปฏิทิน", icon: CalendarDays },
];
const VIEW_KEYS: ViewMode[] = ["list", "kanban", "calendar"];

export function RecruitManager({ items, users, initialView }: { items: Recruit[]; users: UserLite[]; initialView?: string }) {
  const [view, setView] = useState<ViewMode>(VIEW_KEYS.includes(initialView as ViewMode) ? (initialView as ViewMode) : "kanban");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [q, setQ] = useState("");

  // คืนค่า view/filter ล่าสุดตอน mount (ให้ปุ่ม back กลับมามุมเดิม)
  useEffect(() => {
    if (initialView) return;
    try {
      const s = JSON.parse(sessionStorage.getItem("recruit-view-state") || "{}");
      if (VIEW_KEYS.includes(s.view)) setView(s.view);
      if (typeof s.status === "string") setStatusFilter(s.status);
      if (typeof s.source === "string") setSourceFilter(s.source);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem("recruit-view-state", JSON.stringify({ view, status: statusFilter, source: sourceFilter })); } catch {}
    const p = new URLSearchParams();
    if (view !== "kanban") p.set("view", view);
    if (statusFilter !== "ALL") p.set("status", statusFilter);
    if (sourceFilter !== "ALL") p.set("source", sourceFilter);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `/recruit?${qs}` : "/recruit");
  }, [view, statusFilter, sourceFilter]);

  const [editing, setEditing] = useState<Recruit | null>(null);
  const [presetStart, setPresetStart] = useState<Date | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  // mirror ของ rows เพื่อให้ kanban ลากการ์ดแบบ optimistic
  const [rows, setRows] = useState(items);
  const [synced, setSynced] = useState(items);
  if (synced !== items) { setSynced(items); setRows(items); }

  const sources = useMemo(() => {
    const seen = new Set(items.map((r) => r.source));
    return SOURCE_ORDER.filter((s) => seen.has(s));
  }, [items]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) =>
      (statusFilter === "ALL" || r.status === statusFilter) &&
      (sourceFilter === "ALL" || r.source === sourceFilter) &&
      (!term ||
        [r.title, r.position, r.jd, r.note]
          .some((f) => typeof f === "string" && f.toLowerCase().includes(term))),
    );
  }, [rows, statusFilter, sourceFilter, q]);

  const resetFilters = () => { setStatusFilter("ALL"); setSourceFilter("ALL"); setQ(""); };
  const hasFilter = statusFilter !== "ALL" || sourceFilter !== "ALL" || q.trim().length > 0;

  // คลิกการ์ด/ดินสอ → เปิดหน้า detail (แก้ไขแบบ inline ที่นั่น) แทน modal
  const openEdit = (r: Recruit) => { router.push(`/recruit/${r.id}`); };
  const openNew = (d?: Date) => { setEditing(null); setPresetStart(d ?? null); setOpen(true); };

  const del = (r: Recruit) => {
    if (!confirm(`ลบประกาศ "${r.title}"?`)) return;
    start(async () => {
      try { await deleteRecruit(r.id); toast.success("ลบแล้ว"); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  const moveStatus = (id: string, status: RecruitStatus) => {
    const r = rows.find((x) => x.id === id);
    if (!r || r.status === status) return;
    const prev = r.status;
    setRows((rs) => rs.map((x) => (x.id === id ? { ...x, status } : x)));
    start(async () => {
      try {
        await setRecruitStatus(id, status);
        toast.success(`ย้ายไป "${STATUS_META[status].label}"`);
        router.refresh();
      } catch (e) {
        setRows((rs) => rs.map((x) => (x.id === id ? { ...x, status: prev } : x)));
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ViewSwitcher options={VIEWS} value={view} onChange={setView} />

        <SearchInput value={q} onChange={setQ} placeholder="ค้นหาประกาศ…" />
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger size="sm" className="h-8 bg-tint/5 text-xs"><SelectValue placeholder="ทุกช่องทาง" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">ทุกช่องทาง</SelectItem>
            {sources.map((s) => <SelectItem key={s} value={s}><span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", sourceDot(s))} /> {SOURCE_LABEL[s]}</span></SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger size="sm" className="h-8 bg-tint/5 text-xs"><SelectValue placeholder="ทุกสถานะ" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">ทุกสถานะ</SelectItem>
            {STATUS_ORDER.map((s) => <SelectItem key={s} value={s}><span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", STATUS_META[s].dot)} /> {STATUS_META[s].label}</span></SelectItem>)}
          </SelectContent>
        </Select>
        {hasFilter && <button type="button" onClick={resetFilters} className="inline-flex items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground hover:text-foreground"><X className="size-3.5" /> ล้าง</button>}
        <span className="text-xs text-muted-foreground">{filtered.length} รายการ</span>
        <Button type="button" size="sm" className="ml-auto gap-1.5" onClick={() => openNew()}><Plus className="size-4" /> เพิ่มประกาศ</Button>
      </div>

      {view === "list" && <RecruitListView items={filtered} users={users} onEdit={openEdit} onDelete={del} />}
      {view === "kanban" && <RecruitKanbanView items={filtered} onMove={moveStatus} onEdit={openEdit} users={users} />}
      {view === "calendar" && <RecruitCalendarView items={filtered} onCreateOn={openNew} onEdit={openEdit} />}

      <RecruitDialog open={open} onOpenChange={setOpen} editing={editing} presetStart={presetStart} users={users} pending={pending} start={start} onDone={() => { setOpen(false); router.refresh(); }} />
    </div>
  );
}
