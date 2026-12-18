"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Hammer, Rocket, Wrench } from "lucide-react";
import { setProjectPhase } from "@/lib/actions/projects";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Phase = "DEV" | "GOLIVE" | "MA";
const PHASES: { key: Phase; label: string; Icon: typeof Hammer; active: string }[] = [
  { key: "DEV", label: "กำลังพัฒนา", Icon: Hammer, active: "bg-sky-500/15 text-sky-700 dark:text-sky-200 border-sky-500/40" },
  { key: "GOLIVE", label: "Go-live", Icon: Rocket, active: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/40" },
  { key: "MA", label: "ดูแลระบบ (MA)", Icon: Wrench, active: "bg-violet-500/15 text-violet-700 dark:text-violet-200 border-violet-500/40" },
];

export function ProjectPhaseControl({ projectId, phase, canEdit }: { projectId: string; phase: string; canEdit: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const cur = (PHASES.find((p) => p.key === phase) ?? PHASES[0]).key;

  const set = (next: Phase) => {
    if (next === cur) return;
    start(async () => {
      try {
        await setProjectPhase(projectId, next);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  if (!canEdit) {
    const m = PHASES.find((p) => p.key === cur)!;
    return (
      <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium", m.active)}>
        <m.Icon className="size-3.5" /> {m.label}
      </span>
    );
  }

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-tint/10 bg-tint/[0.02] p-0.5">
      {PHASES.map((p) => {
        const on = p.key === cur;
        return (
          <button
            key={p.key}
            type="button"
            onClick={() => set(p.key)}
            disabled={pending}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition",
              on ? p.active : "border-transparent text-muted-foreground hover:bg-tint/5 hover:text-foreground",
            )}
          >
            <p.Icon className="size-3.5" /> {p.label}
          </button>
        );
      })}
    </div>
  );
}
