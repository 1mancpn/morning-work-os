"use client";

import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Circle, Play, Check, Inbox } from "lucide-react";

type Status = "all" | "todo" | "in_progress" | "done";

const OPTIONS: Array<{ key: Status; label: string; icon: React.ElementType; tone: string; ring: string }> = [
  { key: "all", label: "ทั้งหมด", icon: Inbox, tone: "text-muted-foreground", ring: "ring-tint/30" },
  { key: "todo", label: "รอทำ", icon: Circle, tone: "text-sky-600 dark:text-sky-300", ring: "ring-sky-500/40" },
  { key: "in_progress", label: "กำลังทำ", icon: Play, tone: "text-amber-600 dark:text-amber-300", ring: "ring-amber-500/40" },
  { key: "done", label: "เสร็จ", icon: Check, tone: "text-emerald-600 dark:text-emerald-300", ring: "ring-emerald-500/40" },
];

export function TaskStatusTabs({ counts }: { counts: Record<Status, number> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const active = (params.get("status") as Status) || "all";

  const setStatus = (s: Status) => {
    const q = new URLSearchParams(params.toString());
    if (s === "all") q.delete("status");
    else q.set("status", s);
    const qs = q.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {OPTIONS.map((o) => {
        const isActive = active === o.key;
        return (
          <button
            key={o.key}
            onClick={() => setStatus(o.key)}
            className={cn(
              "group flex items-center gap-3 rounded-xl border p-3 text-left transition-all",
              isActive
                ? `border-tint/20 bg-tint/[0.06] ring-1 ${o.ring}`
                : "border-tint/10 bg-tint/[0.02] hover:border-tint/20 hover:bg-tint/[0.04]",
            )}
          >
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-lg border border-tint/10 transition-colors",
                isActive ? "bg-tint/10" : "bg-tint/5",
              )}
            >
              <o.icon className={cn("size-4", o.tone)} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{o.label}</div>
              <div className={cn("text-xl font-semibold tabular-nums", o.tone)}>{counts[o.key]}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
