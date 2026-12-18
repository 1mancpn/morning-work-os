"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import type { ContentStatus } from "@prisma/client";
import { KanbanBoard } from "@/components/common/kanban-board";
import { UserAvatar } from "@/components/common/user-avatar";
import { ChannelTag, DateChips } from "@/components/content/content-card-bits";
import type { Content, UserLite } from "@/components/content/content-dialog";
import { STATUS_META, STATUS_ORDER } from "@/lib/content-meta";

export function ContentKanbanView({ items, onMove, users }: { items: Content[]; onMove: (id: string, status: ContentStatus) => void; users: UserLite[] }) {
  const router = useRouter();
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  return (
    <KanbanBoard
      columns={STATUS_ORDER}
      items={items}
      getId={(c) => c.id}
      getStatus={(c) => c.status}
      columnMeta={(s) => STATUS_META[s]}
      onMove={onMove}
      renderCard={(c) => {
        const u = c.responsibleId ? userMap.get(c.responsibleId) : null;
        return (
          <button type="button" onClick={() => router.push(`/content/${c.id}`)} className="block w-full text-left">
            <div className="line-clamp-2 pr-3 text-xs text-foreground">{c.title}</div>
            <div className="mt-1.5 flex items-center justify-between gap-1">
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
                <ChannelTag c={c} iconClass="size-3.5" />
                <DateChips c={c} />
                {c.shareProgress && (
                  <span
                    title="แชร์เข้ากลุ่ม (แชร์แล้ว/เลือกไว้)"
                    className={
                      "inline-flex items-center gap-0.5 rounded px-1 py-px text-[9px] font-medium " +
                      (c.shareProgress.done >= c.shareProgress.total
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-300")
                    }
                  >
                    กลุ่ม {c.shareProgress.done}/{c.shareProgress.total}
                  </span>
                )}
              </span>
              {u && <UserAvatar user={u} />}
            </div>
          </button>
        );
      }}
    />
  );
}
