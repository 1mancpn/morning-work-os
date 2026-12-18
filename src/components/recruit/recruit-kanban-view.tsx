"use client";

import { useMemo } from "react";
import { Users as UsersIcon } from "lucide-react";
import type { RecruitStatus } from "@prisma/client";
import { KanbanBoard } from "@/components/common/kanban-board";
import { UserAvatar } from "@/components/common/user-avatar";
import { SourceTag, DateChips } from "@/components/recruit/recruit-card-bits";
import type { Recruit, UserLite } from "@/components/recruit/recruit-dialog";
import { STATUS_META, STATUS_ORDER } from "@/lib/recruit-meta";

export function RecruitKanbanView({ items, onMove, onEdit, users }: { items: Recruit[]; onMove: (id: string, status: RecruitStatus) => void; onEdit: (r: Recruit) => void; users: UserLite[] }) {
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  return (
    <KanbanBoard
      columns={STATUS_ORDER}
      items={items}
      getId={(r) => r.id}
      getStatus={(r) => r.status}
      columnMeta={(s) => STATUS_META[s]}
      onMove={onMove}
      renderCard={(r) => {
        const u = r.responsibleId ? userMap.get(r.responsibleId) : null;
        return (
          <button type="button" onClick={() => onEdit(r)} className="block w-full text-left">
            <div className="line-clamp-2 pr-3 text-xs text-foreground">{r.title}</div>
            {(r.position || r.headcount != null) && (
              <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted-foreground">
                {r.position && <span className="truncate">{r.position}</span>}
                {r.headcount != null && <span className="inline-flex items-center gap-0.5"><UsersIcon className="size-2.5" /> {r.headcount}</span>}
              </div>
            )}
            <div className="mt-1.5 flex items-center justify-between gap-1">
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
                <SourceTag r={r} />
                <DateChips r={r} />
              </span>
              {u && <UserAvatar user={u} />}
            </div>
          </button>
        );
      }}
    />
  );
}
