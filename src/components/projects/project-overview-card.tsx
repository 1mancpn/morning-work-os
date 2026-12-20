import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AlertCircle, Users, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatThaiDate } from "@/lib/utils";
import { MemberHoverList, MemberAvatarStack } from "@/components/common/member-hover-list";
import { phaseMeta } from "@/lib/projects/phase";
import type { ProjectStatus } from "@prisma/client";

type Props = {
  name: string;
  slug: string;
  status: ProjectStatus;
  phase?: string;
  color?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  team?: { name: string } | null;
  owner?: { name: string | null; image: string | null; position?: string | null } | null;
  members?: { id: string; name: string | null; image: string | null; position?: string | null }[];
  endDate?: Date | null;
  stats: {
    total: number;
    done: number;
    inProgress: number;
    blocked: number;
    cancelled?: number;
    todo?: number;
    overdue: number;
    progress: number;
    contributors: number;
  };
};

const statusStyle: Record<ProjectStatus, string> = {
  PLANNING: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  ACTIVE: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  PAUSED: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  COMPLETED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
  ARCHIVED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};

export function ProjectOverviewCard(p: Props) {
  const accent = p.color ?? "#a1a1aa";

  return (
    <Card className="group relative flex h-full flex-col overflow-hidden border-tint/10 bg-gradient-to-b from-tint/[0.04] to-transparent transition-colors hover:border-tint/20">
      <div
        className="absolute inset-x-0 top-0 h-0.5"
        style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }}
      />
      <CardContent className="flex flex-1 flex-col space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {p.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.logoUrl} alt="" className="size-6 shrink-0 rounded-md border border-tint/10 object-contain" />
              ) : (
                <span className="size-2 rounded-full" style={{ background: accent }} />
              )}
              <h3 className="truncate font-semibold">{p.name}</h3>
            </div>
            <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{p.slug}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {(() => {
              const ph = phaseMeta(p.phase);
              return (
                <Badge variant="outline" className={cn("gap-1", ph.cls)}>
                  <ph.Icon className="size-3" /> {ph.label}
                </Badge>
              );
            })()}
            <Badge variant="outline" className={statusStyle[p.status]}>{p.status}</Badge>
          </div>
        </div>

        {p.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{p.description}</p>
        )}

        {(() => {
          const { done, inProgress, blocked, total, progress, overdue } = p.stats;
          const cancelled = p.stats.cancelled ?? 0;
          const todo = p.stats.todo ?? Math.max(0, total - done - inProgress - blocked - cancelled);
          const active = Math.max(0, total - cancelled); // งานที่ยังนับ (ไม่รวมยกเลิก)
          const pct = (n: number) => (active > 0 ? (n / active) * 100 : 0);
          return (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">ความคืบหน้า</span>
                <span className="font-semibold tabular-nums">{progress}% · {done}/{active} เสร็จ</span>
              </div>
              {/* แถบสถานะแยกสี — รวมกันลงตัวเท่ากับงานที่ยังนับ */}
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-tint/5">
                {done > 0 && <div className="bg-emerald-400" style={{ width: `${pct(done)}%` }} />}
                {inProgress > 0 && <div className="bg-amber-400" style={{ width: `${pct(inProgress)}%` }} />}
                {blocked > 0 && <div className="bg-red-400" style={{ width: `${pct(blocked)}%` }} />}
                {todo > 0 && <div className="bg-zinc-500" style={{ width: `${pct(todo)}%` }} />}
              </div>
              {/* legend — bucket ไม่ซ้อนกัน + ป้ายเกินกำหนดแยกต่างหาก */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                <Legend dot="bg-emerald-400" label="เสร็จ" n={done} />
                <Legend dot="bg-amber-400" label="ทำอยู่" n={inProgress} />
                {todo > 0 && <Legend dot="bg-zinc-500" label="รอทำ" n={todo} />}
                {blocked > 0 && <Legend dot="bg-red-400" label="ติดขัด" n={blocked} />}
                {overdue > 0 && (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 font-medium text-red-600 dark:text-red-300">
                    <AlertCircle className="size-3" /> เกินกำหนด {overdue}
                  </span>
                )}
              </div>
            </div>
          );
        })()}

        {p.members && p.members.length > 0 && (
          <div className="space-y-1.5">
            <MemberAvatarStack members={p.members} max={8} />
            <MemberHoverList members={p.members} />
          </div>
        )}

        <div className="mt-auto flex items-center justify-between pt-1 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            {p.owner && (
              <div className="flex items-center gap-1.5">
                <Avatar className="size-5">
                  {p.owner.image && <AvatarImage src={p.owner.image} />}
                  <AvatarFallback className="bg-muted text-[9px]">{p.owner.name?.[0] ?? "?"}</AvatarFallback>
                </Avatar>
                <span className="truncate max-w-[80px]">{p.owner.name}</span>
              </div>
            )}
            <span className="flex items-center gap-1" title={`ผู้เกี่ยวข้องในโปรเจกต์ — มีงานรับผิดชอบ ${p.stats.contributors} คน`}>
              <Users className="size-3" /> {p.members?.length ?? 0} คน{p.stats.contributors > 0 ? ` · มีงาน ${p.stats.contributors}` : ""}
            </span>
          </div>
          {p.endDate && (
            <span className="flex items-center gap-1">
              <Calendar className="size-3" /> {formatThaiDate(p.endDate)}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function Legend({ dot, label, n }: { dot: string; label: string; n: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", dot)} />
      {label} <span className="font-semibold tabular-nums text-foreground">{n}</span>
    </span>
  );
}
