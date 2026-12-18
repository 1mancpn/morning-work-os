"use client";

import { useMemo } from "react";
import { Pencil, Trash2, Play, Send, CalendarX2, Users as UsersIcon } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { UserAvatar } from "@/components/common/user-avatar";
import { StatusBadge } from "@/components/common/status-badge";
import { SourceTag, dm } from "@/components/recruit/recruit-card-bits";
import type { Recruit, UserLite } from "@/components/recruit/recruit-dialog";
import { STATUS_META } from "@/lib/recruit-meta";
import { cn } from "@/lib/utils";

const COLS = "sm:grid-cols-[1fr_150px_170px_140px_56px]";
const effDate = (r: Recruit) => r.publishAt ?? r.startAt;

export function RecruitListView({ items, users, onEdit, onDelete }: { items: Recruit[]; users: UserLite[]; onEdit: (r: Recruit) => void; onDelete: (r: Recruit) => void }) {
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  if (items.length === 0) return <EmptyState message="ยังไม่มีประกาศรับสมัคร" />;
  const sorted = [...items].sort((a, b) => {
    const da = effDate(a), db = effDate(b);
    if (da && db) return new Date(db).getTime() - new Date(da).getTime();
    if (da) return -1;
    if (db) return 1;
    return 0;
  });
  return (
    <div className="overflow-hidden rounded-xl border border-tint/10">
      <div className={cn("hidden gap-3 border-b border-tint/10 bg-tint/[0.03] px-3 py-2 text-[11px] font-medium text-muted-foreground sm:grid", COLS)}>
        <div>ประกาศ</div>
        <div>ช่องทาง</div>
        <div>วันที่</div>
        <div>สถานะ</div>
        <div className="text-right">จัดการ</div>
      </div>
      <div className="divide-y divide-tint/5">
        {sorted.map((r) => {
          const u = r.responsibleId ? userMap.get(r.responsibleId) : null;
          return (
            <div key={r.id} className={cn("group grid grid-cols-1 gap-1.5 px-3 py-2.5 transition-colors hover:bg-tint/[0.02] sm:items-center sm:gap-3", COLS)}>
              <div className="min-w-0">
                <button type="button" onClick={() => onEdit(r)} className="flex items-center gap-2 text-left text-sm text-foreground hover:text-foreground">
                  <span className={cn("size-2 shrink-0 rounded-full", STATUS_META[r.status].dot)} />
                  <span className="truncate hover:underline" title={r.title}>{r.title}</span>
                </button>
                <p className="mt-0.5 flex items-center gap-2 truncate pl-4 text-[11px] text-muted-foreground">
                  {r.position && <span className="truncate">{r.position}</span>}
                  {r.headcount != null && <span className="inline-flex items-center gap-1"><UsersIcon className="size-3" /> {r.headcount}</span>}
                </p>
              </div>
              <div className="pl-4 text-[11px] sm:pl-0"><SourceTag r={r} /></div>
              <div className="flex flex-col gap-0.5 pl-4 text-[11px] sm:pl-0">
                {r.publishAt && <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-300"><Send className="size-3" /> ลง {dm(r.publishAt)}</span>}
                {r.closeAt && <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-300"><CalendarX2 className="size-2.5" /> ปิด {dm(r.closeAt)}</span>}
                {!r.publishAt && r.startAt && <span className="inline-flex items-center gap-1 text-muted-foreground"><Play className="size-2.5" /> ร่าง {dm(r.startAt)}</span>}
                {!r.publishAt && !r.startAt && !r.closeAt && <span className="text-muted-foreground">—</span>}
              </div>
              <div className="flex items-center gap-2 pl-4 sm:pl-0">
                <StatusBadge meta={STATUS_META[r.status]} />
                {u && <UserAvatar user={u} />}
              </div>
              <div className="flex items-center gap-1 pl-3 sm:justify-end sm:pl-0 sm:opacity-0 sm:transition group-hover:sm:opacity-100">
                <button type="button" onClick={() => onEdit(r)} className="rounded p-1 text-muted-foreground hover:text-foreground"><Pencil className="size-3.5" /></button>
                <button type="button" onClick={() => onDelete(r)} className="rounded p-1 text-muted-foreground hover:text-red-600 dark:text-red-400"><Trash2 className="size-3.5" /></button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
