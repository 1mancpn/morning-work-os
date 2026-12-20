"use client";

import { useState, useMemo, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ContentStatus, ChannelPlatform } from "@prisma/client";
import { Plus, List, KanbanSquare, CalendarDays, LayoutDashboard, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ViewSwitcher } from "@/components/common/view-switcher";
import { SearchInput } from "@/components/common/search-input";
import { PlatformIcon } from "@/components/content/platform-icon";
import { ContentDialog, type Content, type ChannelLite, type UserLite } from "@/components/content/content-dialog";
import { ContentDashboard, type DashPage, type DashGoal } from "@/components/content/content-dashboard";
import { ContentListView } from "@/components/content/content-list-view";
import { ContentKanbanView } from "@/components/content/content-kanban-view";
import { ContentCalendarView } from "@/components/content/content-calendar-view";
import { updateContent, deleteContent } from "@/lib/actions/content";
import { STATUS_META, STATUS_ORDER, PLATFORM_LABEL } from "@/lib/content/meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type { Content };

type ViewMode = "dashboard" | "list" | "kanban" | "calendar";
const VIEWS = [
  { key: "dashboard" as const, label: "แดชบอร์ด", icon: LayoutDashboard },
  { key: "list" as const, label: "ลิสต์", icon: List },
  { key: "kanban" as const, label: "Kanban", icon: KanbanSquare },
  { key: "calendar" as const, label: "ปฏิทิน", icon: CalendarDays },
];
const VIEW_KEYS: ViewMode[] = ["dashboard", "list", "kanban", "calendar"];

export function ContentManager({ items, channels, pages, goals, users, initialView, initialStatus, initialPage, initialPlatform }: { items: Content[]; channels: ChannelLite[]; pages: DashPage[]; goals: DashGoal[]; users: UserLite[]; initialView?: string; initialStatus?: string; initialPage?: string; initialPlatform?: string }) {
  const [view, setView] = useState<ViewMode>(VIEW_KEYS.includes(initialView as ViewMode) ? (initialView as ViewMode) : "dashboard");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus ?? "ALL");
  const [pageFilter, setPageFilter] = useState<string>(initialPage ?? "ALL");
  const [platformFilter, setPlatformFilter] = useState<string>(initialPlatform ?? "ALL");
  const [q, setQ] = useState("");

  // Restore the last view/filters on mount, so the back button from a content detail
  // returns to the same view — robust against Next's RSC cache ignoring ?query changes.
  // A URL ?view= (shared link) takes precedence and skips the restore.
  useEffect(() => {
    if (initialView) return;
    try {
      const s = JSON.parse(sessionStorage.getItem("content-view-state") || "{}");
      if (VIEW_KEYS.includes(s.view)) setView(s.view);
      if (typeof s.status === "string") setStatusFilter(s.status);
      if (typeof s.page === "string") setPageFilter(s.page);
      if (typeof s.platform === "string") setPlatformFilter(s.platform);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist current view/filters (sessionStorage = source of truth for back-nav; URL = cosmetic/shareable).
  useEffect(() => {
    try { sessionStorage.setItem("content-view-state", JSON.stringify({ view, status: statusFilter, page: pageFilter, platform: platformFilter })); } catch {}
    const p = new URLSearchParams();
    if (view !== "dashboard") p.set("view", view);
    if (statusFilter !== "ALL") p.set("status", statusFilter);
    if (pageFilter !== "ALL") p.set("page", pageFilter);
    if (platformFilter !== "ALL") p.set("platform", platformFilter);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `/content?${qs}` : "/content");
  }, [view, statusFilter, pageFilter, platformFilter]);
  const [editing, setEditing] = useState<Content | null>(null);
  const [presetStart, setPresetStart] = useState<Date | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  // Local mirror of the server rows so the kanban can move cards optimistically.
  // Re-syncs whenever the prop reference changes (after router.refresh()).
  const [rows, setRows] = useState(items);
  const [synced, setSynced] = useState(items);
  if (synced !== items) { setSynced(items); setRows(items); }

  // channelId -> pageId, so we can filter by page without threading it onto every row.
  const channelPage = useMemo(() => new Map(channels.map((c) => [c.id, c.pageId ?? null])), [channels]);
  // platforms actually in use, in a stable order
  const platforms = useMemo(() => {
    const seen = new Set(channels.map((c) => c.platform));
    return (Object.keys(PLATFORM_LABEL) as ChannelPlatform[]).filter((p) => seen.has(p));
  }, [channels]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((c) =>
      (statusFilter === "ALL" || c.status === statusFilter) &&
      (pageFilter === "ALL" || (c.channelId != null && channelPage.get(c.channelId) === pageFilter)) &&
      (platformFilter === "ALL" || c.channel?.platform === platformFilter) &&
      (!term ||
        [c.title, c.brief, c.note, c.channel?.name]
          .some((f) => typeof f === "string" && f.toLowerCase().includes(term))),
    );
  }, [rows, statusFilter, pageFilter, platformFilter, channelPage, q]);

  const resetFilters = () => { setStatusFilter("ALL"); setPageFilter("ALL"); setPlatformFilter("ALL"); setQ(""); };
  const hasFilter = statusFilter !== "ALL" || pageFilter !== "ALL" || platformFilter !== "ALL" || q.trim().length > 0;

  const openEdit = (c: Content) => { setEditing(c); setPresetStart(null); setOpen(true); };
  const openNew = (d?: Date) => { setEditing(null); setPresetStart(d ?? null); setOpen(true); };

  const del = (c: Content) => {
    if (!confirm(`ลบคอนเทนต์ "${c.title}"?`)) return;
    start(async () => {
      try { await deleteContent(c.id); toast.success("ลบแล้ว"); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  // Kanban drag: move a card to another status column.
  const moveStatus = (id: string, status: ContentStatus) => {
    const c = rows.find((x) => x.id === id);
    if (!c || c.status === status) return;
    const prev = c.status;
    setRows((rs) => rs.map((x) => (x.id === id ? { ...x, status } : x)));
    start(async () => {
      try {
        await updateContent(id, { title: c.title, channelId: c.channelId, status, startAt: c.startAt, publishAt: c.publishAt, link: c.link, refs: c.refs, brief: c.brief, note: c.note, responsibleId: c.responsibleId, doerId: c.doerId, reviewerId: c.reviewerId, posterId: c.posterId });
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

        {view !== "dashboard" && (
          <>
            <SearchInput value={q} onChange={setQ} placeholder="ค้นหาคอนเทนต์…" />
            <Select value={pageFilter} onValueChange={setPageFilter}>
              <SelectTrigger size="sm" className="h-8 bg-tint/5 text-xs"><SelectValue placeholder="ทุกเพจ" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">ทุกเพจ</SelectItem>
                {pages.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={platformFilter} onValueChange={setPlatformFilter}>
              <SelectTrigger size="sm" className="h-8 bg-tint/5 text-xs"><SelectValue placeholder="ทุกแพลตฟอร์ม" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">ทุกแพลตฟอร์ม</SelectItem>
                {platforms.map((p) => <SelectItem key={p} value={p}><span className="inline-flex items-center gap-1.5"><PlatformIcon platform={p} className="size-3.5" /> {PLATFORM_LABEL[p]}</span></SelectItem>)}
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
          </>
        )}
        <Button type="button" size="sm" className="ml-auto gap-1.5" onClick={() => openNew()}><Plus className="size-4" /> เพิ่มคอนเทนต์</Button>
      </div>

      {view === "dashboard" && <ContentDashboard items={rows} pages={pages} goals={goals} />}
      {view === "list" && <ContentListView items={filtered} onEdit={openEdit} onDelete={del} />}
      {view === "kanban" && <ContentKanbanView items={filtered} onMove={moveStatus} users={users} />}
      {view === "calendar" && <ContentCalendarView items={filtered} onCreateOn={openNew} />}

      <ContentDialog open={open} onOpenChange={setOpen} editing={editing} presetStart={presetStart} pages={pages} users={users} pending={pending} start={start} onDone={() => { setOpen(false); router.refresh(); }} />
    </div>
  );
}
