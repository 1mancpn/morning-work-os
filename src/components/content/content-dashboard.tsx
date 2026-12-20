"use client";

import { useState, useTransition } from "react";
import type { ChannelPlatform, ContentStatus } from "@prisma/client";
import { Check, Target, Send, Clock } from "lucide-react";
import { PlatformIcon } from "@/components/content/platform-icon";
import { PLATFORM_LABEL } from "@/lib/content/meta";
import { setContentGoal } from "@/lib/actions/content";
import { cn } from "@/lib/utils";
import { startOfWeek, endOfWeek, format } from "date-fns";
import { th } from "date-fns/locale";
import { toast } from "sonner";

type DashItem = { channelId: string | null; status: ContentStatus; publishAt: string | null };
type DashChannel = { id: string; name: string; platform: ChannelPlatform };
export type DashPage = { id: string; name: string; logoUrl: string | null; channels: DashChannel[] };
export type DashGoal = { pageId: string | null; channelId: string | null; postsPerWeek: number };

export function ContentDashboard({ items, pages, goals }: { items: DashItem[]; pages: DashPage[]; goals: DashGoal[] }) {
  const now = new Date();
  const ws = startOfWeek(now, { weekStartsOn: 1 });
  const we = endOfWeek(now, { weekStartsOn: 1 });
  const inWeek = (d: string) => { const x = new Date(d); return x >= ws && x <= we; };

  const channelGoal = new Map(goals.filter((g) => g.channelId).map((g) => [g.channelId!, g.postsPerWeek]));
  const pageGoal = new Map(goals.filter((g) => g.pageId).map((g) => [g.pageId!, g.postsPerWeek]));

  const statsFor = (channelId: string) => ({
    posted: items.filter((i) => i.channelId === channelId && i.status === "PUBLISHED" && i.publishAt && inWeek(i.publishAt)).length,
    pending: items.filter((i) => i.channelId === channelId && i.status === "SCHEDULED").length,
  });

  // channels with no page → grouped under a synthetic "อื่น ๆ" page
  const linkedIds = new Set(pages.flatMap((p) => p.channels.map((c) => c.id)));
  const orphanChannelIds = Array.from(new Set(items.map((i) => i.channelId).filter((id): id is string => !!id && !linkedIds.has(id))));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="size-3.5" /> สัปดาห์นี้ {format(ws, "d MMM", { locale: th })} – {format(we, "d MMM", { locale: th })}
      </div>

      {pages.length === 0 && orphanChannelIds.length === 0 && (
        <p className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center text-sm text-muted-foreground">
          ยังไม่มีเพจ/ช่องทาง — สร้างได้ที่หน้า “จัดการช่องทาง”
        </p>
      )}

      {pages.map((p) => {
        const roll = p.channels.reduce((a, c) => { const s = statsFor(c.id); return { posted: a.posted + s.posted, pending: a.pending + s.pending }; }, { posted: 0, pending: 0 });
        const pTarget = pageGoal.get(p.id) ?? p.channels.reduce((a, c) => a + (channelGoal.get(c.id) ?? 0), 0);
        return (
          <div key={p.id} className="rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="flex items-center gap-3 border-b border-tint/10 p-3">
              {p.logoUrl
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={p.logoUrl} alt="" className="size-9 shrink-0 rounded-lg object-cover" />
                : <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-tint/5 text-sm font-semibold text-muted-foreground">{p.name[0]?.toUpperCase() ?? "?"}</span>}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300"><Send className="size-3" /> ลงแล้ว {roll.posted}</span>
                  <span>รอลง {roll.pending}</span>
                  <GoalBadge posted={roll.posted} target={pTarget} />
                </div>
              </div>
              <GoalSetter scope={{ pageId: p.id }} value={pageGoal.get(p.id) ?? 0} label="เป้าทั้งเพจ" />
            </div>
            <div className="divide-y divide-tint/5">
              {p.channels.length === 0 && <div className="px-4 py-3 text-xs text-muted-foreground">ยังไม่มีช่องทางในเพจนี้</div>}
              {p.channels.map((c) => <ChannelRow key={c.id} c={c} stats={statsFor(c.id)} goal={channelGoal.get(c.id) ?? 0} />)}
            </div>
          </div>
        );
      })}

      {orphanChannelIds.length > 0 && (
        <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
          <div className="border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-muted-foreground">ช่องทางที่ยังไม่อยู่ในเพจ</div>
          <div className="divide-y divide-tint/5">
            {orphanChannelIds.map((id) => (
              <ChannelRow key={id} c={{ id, name: "ช่องทาง", platform: "OTHER" as ChannelPlatform }} stats={statsFor(id)} goal={channelGoal.get(id) ?? 0} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ChannelRow({ c, stats, goal }: { c: DashChannel; stats: { posted: number; pending: number }; goal: number }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <PlatformIcon platform={c.platform} className="size-4" />
      <div className="w-24 shrink-0 truncate text-xs text-muted-foreground">{PLATFORM_LABEL[c.platform]}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300"><Send className="size-3" /> ลงแล้ว {stats.posted}{goal > 0 ? `/${goal}` : ""}</span>
          <span>· รอลง {stats.pending}</span>
        </div>
        {goal > 0 && (
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-tint/10">
            <div className={cn("h-full rounded-full", stats.posted >= goal ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${Math.min(100, (stats.posted / goal) * 100)}%` }} />
          </div>
        )}
      </div>
      <GoalBadge posted={stats.posted} target={goal} />
      <GoalSetter scope={{ channelId: c.id }} value={goal} label="เป้า/สัปดาห์" />
    </div>
  );
}

function GoalBadge({ posted, target }: { posted: number; target: number }) {
  if (target <= 0) return <span className="shrink-0 text-[10px] text-muted-foreground">ยังไม่ตั้งเป้า</span>;
  const met = posted >= target;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium", met ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-amber-500/15 text-amber-600 dark:text-amber-300")}>
      {met ? <><Check className="size-3" /> ตามเป้า</> : `ขาดอีก ${target - posted}`}
    </span>
  );
}

function GoalSetter({ scope, value, label }: { scope: { pageId?: string; channelId?: string }; value: number; label: string }) {
  const [v, setV] = useState(String(value || ""));
  const [pending, start] = useTransition();

  const save = (next: string) => {
    const n = Number(next);
    if (next === String(value || "") || Number.isNaN(n)) return;
    start(async () => {
      try { await setContentGoal(scope, n); toast.success("ตั้งเป้าแล้ว"); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  return (
    <label className="flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground" title={`${label} (โพสต์/สัปดาห์)`}>
      <Target className="size-3" />
      <input
        type="number" min={0} max={100} inputMode="numeric"
        value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={(e) => save(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        disabled={pending}
        placeholder="–"
        className="w-10 rounded border border-tint/10 bg-tint/5 px-1 py-0.5 text-center text-xs text-foreground outline-none focus:border-emerald-400/40 disabled:opacity-50"
      />
      <span>/สัปดาห์</span>
    </label>
  );
}
