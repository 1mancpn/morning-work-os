"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TaskTab = { key: string; label: string; count?: number; content: ReactNode };

// Tabbed container for the task detail's main column. Underline style matches the
// app's primary TabNav. Only the active tab's content is mounted.
export function TaskTabs({ tabs }: { tabs: TaskTab[] }) {
  const [active, setActive] = useState(tabs[0]?.key);
  const cur = tabs.find((t) => t.key === active) ?? tabs[0];

  return (
    <div className="space-y-3">
      <div className="border-b border-tint/10">
        <nav className="-mb-px flex flex-wrap gap-1">
          {tabs.map((t) => {
            const on = t.key === cur?.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActive(t.key)}
                className={cn(
                  "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition",
                  on ? "border-amber-400 font-medium text-foreground" : "border-transparent text-muted-foreground hover:border-tint/20 hover:text-foreground",
                )}
              >
                {t.label}
                {t.count != null && (
                  <span className={cn("inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums", on ? "bg-amber-500/20 text-amber-700 dark:text-amber-200" : "bg-tint/5 text-muted-foreground")}>
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
      <div>{cur?.content}</div>
    </div>
  );
}
