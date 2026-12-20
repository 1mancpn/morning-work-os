"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProjectOverviewCard } from "@/components/projects/project-overview-card";
import { PHASE_ORDER, phaseMeta } from "@/lib/projects/phase";
import { cn } from "@/lib/utils";

type Item = Parameters<typeof ProjectOverviewCard>[0] & { id: string; owned: boolean; myTasks: number };

export function ProjectsGrid({ projects }: { projects: Item[] }) {
  const [phase, setPhase] = useState<string>("ALL");

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: projects.length };
    for (const p of projects) c[p.phase ?? "DEV"] = (c[p.phase ?? "DEV"] ?? 0) + 1;
    return c;
  }, [projects]);

  const shown = phase === "ALL" ? projects : projects.filter((p) => (p.phase ?? "DEV") === phase);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip active={phase === "ALL"} onClick={() => setPhase("ALL")} label="ทั้งหมด" count={counts.ALL} />
        {PHASE_ORDER.map((key) => {
          const m = phaseMeta(key);
          return (
            <Chip key={key} active={phase === key} onClick={() => setPhase(key)} label={m.label} count={counts[key] ?? 0} dot={m.dot} />
          );
        })}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-tint/10 py-10 text-center text-sm text-muted-foreground">ไม่มีโปรเจกต์ในช่วงนี้</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <div key={p.id} className="flex h-full min-w-0 flex-col gap-1.5">
              <Link href={`/projects/${p.slug}`} className="block min-w-0 flex-1 transition hover:opacity-95">
                <ProjectOverviewCard {...p} />
              </Link>
              {(p.owned || p.myTasks > 0) && (
                <div className="flex items-center gap-1.5 px-1">
                  {p.owned && (
                    <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-300">
                      <Crown className="mr-1 size-2.5" /> เจ้าของ
                    </Badge>
                  )}
                  {p.myTasks > 0 && (
                    <Badge variant="outline" className="border-sky-500/30 bg-sky-500/10 text-[10px] text-sky-600 dark:text-sky-300">
                      งานของฉัน {p.myTasks}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ active, onClick, label, count, dot }: { active: boolean; onClick: () => void; label: string; count: number; dot?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition",
        active ? "border-tint/30 bg-tint/10 text-foreground" : "border-tint/10 bg-tint/[0.02] text-muted-foreground hover:bg-tint/5",
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", dot)} />}
      {label}
      <span className="tabular-nums text-muted-foreground">{count}</span>
    </button>
  );
}
