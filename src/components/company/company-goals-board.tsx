"use client";

import { useTransition } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Target, Flag, TrendingUp, Trophy, AlertTriangle, Check, Trash2 } from "lucide-react";
import { updateCompanyGoal, deleteCompanyGoal } from "@/lib/actions/company-goals";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatThaiDate } from "@/lib/utils";
import type { CompanyGoal, CompanyGoalStatus } from "@prisma/client";
import { useRouter } from "next/navigation";

const STATUS_META: Record<CompanyGoalStatus, { icon: React.ElementType; tone: string; label: string }> = {
  PLANNED: { icon: Flag, tone: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", label: "วางแผน" },
  ACTIVE: { icon: TrendingUp, tone: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", label: "กำลังทำ" },
  AT_RISK: { icon: AlertTriangle, tone: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300", label: "เสี่ยง" },
  ACHIEVED: { icon: Trophy, tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", label: "สำเร็จ" },
  MISSED: { icon: AlertTriangle, tone: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300", label: "ไม่สำเร็จ" },
};

export function CompanyGoalsBoard({
  goals,
  isAdmin,
  users,
}: {
  goals: CompanyGoal[];
  isAdmin: boolean;
  users: { id: string; name: string | null; email: string }[];
}) {
  if (goals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center">
        <Target className="size-10 text-muted-foreground" />
        <p className="mt-3 text-sm text-muted-foreground">ยังไม่มีเป้าหมายบริษัท</p>
        {isAdmin && <p className="mt-1 text-xs text-muted-foreground">กด "สร้างเป้าบริษัท" มุมขวาบนเพื่อเริ่ม</p>}
      </div>
    );
  }

  const userMap = new Map(users.map((u) => [u.id, u]));

  // Group by status
  const active = goals.filter((g) => g.status === "ACTIVE" || g.status === "AT_RISK");
  const planned = goals.filter((g) => g.status === "PLANNED");
  const done = goals.filter((g) => g.status === "ACHIEVED" || g.status === "MISSED");

  return (
    <div className="space-y-6">
      {active.length > 0 && (
        <Section title="🔥 กำลังทำ">
          <div className="grid gap-3 md:grid-cols-2">
            {active.map((g) => (
              <GoalCard key={g.id} goal={g} isAdmin={isAdmin} owner={g.ownerId ? userMap.get(g.ownerId) ?? null : null} />
            ))}
          </div>
        </Section>
      )}

      {planned.length > 0 && (
        <Section title="🗓️ กำลังจะทำ">
          <div className="grid gap-3 md:grid-cols-2">
            {planned.map((g) => (
              <GoalCard key={g.id} goal={g} isAdmin={isAdmin} owner={g.ownerId ? userMap.get(g.ownerId) ?? null : null} />
            ))}
          </div>
        </Section>
      )}

      {done.length > 0 && (
        <Section title="📦 เสร็จสิ้นแล้ว">
          <div className="grid gap-3 md:grid-cols-2">
            {done.map((g) => (
              <GoalCard key={g.id} goal={g} isAdmin={isAdmin} owner={g.ownerId ? userMap.get(g.ownerId) ?? null : null} />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>
      {children}
    </div>
  );
}

function GoalCard({
  goal,
  isAdmin,
  owner,
}: {
  goal: CompanyGoal;
  isAdmin: boolean;
  owner: { name: string | null; email: string } | null;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const meta = STATUS_META[goal.status];
  const Icon = meta.icon;

  const setStatus = (status: CompanyGoalStatus) => {
    start(async () => {
      await updateCompanyGoal(goal.id, { status });
      router.refresh();
    });
  };

  const setProgress = (progress: number) => {
    start(async () => {
      await updateCompanyGoal(goal.id, { progress, status: progress === 100 ? "ACHIEVED" : "ACTIVE" });
      router.refresh();
    });
  };

  const del = () => {
    if (!confirm("ลบเป้านี้?")) return;
    start(async () => {
      try {
        await deleteCompanyGoal(goal.id);
        toast.success("ลบแล้ว");
      } catch {
        toast.error("ลบไม่ได้");
      }
    });
  };

  return (
    <Card className={cn("border bg-tint/[0.02]", meta.tone.split(" ")[0])}>
      <CardContent className="p-4">
        <div className="flex items-start gap-2">
          <Badge variant="outline" className={cn("shrink-0 gap-1 text-[10px]", meta.tone)}>
            <Icon className="size-3" /> {meta.label}
          </Badge>
          <h3 className="flex-1 text-sm font-semibold leading-tight">{goal.title}</h3>
          {isAdmin && (
            <button onClick={del} disabled={pending} className="text-muted-foreground hover:text-red-600 dark:text-red-400">
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
        {goal.description && <p className="mt-1.5 text-xs text-muted-foreground">{goal.description}</p>}
        <div className="mt-3 flex items-center gap-2">
          <Progress value={goal.progress} className="h-1.5 flex-1" />
          <span className="w-10 text-right font-mono text-[11px] tabular-nums text-muted-foreground">{goal.progress}%</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          <span>{goal.scope} · {formatThaiDate(goal.periodStart)} - {formatThaiDate(goal.periodEnd)}</span>
          {owner && <span>👤 {owner.name ?? owner.email}</span>}
        </div>
        {isAdmin && (
          <div className="mt-3 flex flex-wrap gap-1">
            {[25, 50, 75, 100].map((p) => (
              <button
                key={p}
                onClick={() => setProgress(p)}
                disabled={pending}
                className="rounded border border-tint/10 px-2 py-0.5 text-[10px] text-muted-foreground hover:bg-tint/5 hover:text-foreground"
              >
                {p === 100 ? <Check className="inline size-3" /> : `${p}%`}
              </button>
            ))}
            {goal.status !== "AT_RISK" && goal.status !== "ACHIEVED" && (
              <button
                onClick={() => setStatus("AT_RISK")}
                disabled={pending}
                className="rounded border border-amber-500/30 bg-amber-500/5 px-2 py-0.5 text-[10px] text-amber-600 dark:text-amber-300 hover:bg-amber-500/10"
              >
                เสี่ยง
              </button>
            )}
            {goal.status !== "ACTIVE" && goal.status !== "ACHIEVED" && (
              <button
                onClick={() => setStatus("ACTIVE")}
                disabled={pending}
                className="rounded border border-sky-500/30 bg-sky-500/5 px-2 py-0.5 text-[10px] text-sky-600 dark:text-sky-300 hover:bg-sky-500/10"
              >
                ปกติ
              </button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
