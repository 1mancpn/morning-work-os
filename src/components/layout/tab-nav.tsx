import Link from "next/link";
import { cn } from "@/lib/utils";

export type TabTone = "red" | "amber" | "emerald" | "sky" | "violet";

export type TabItem = {
  key: string;
  label: string;
  count?: number;
  badge?: TabTone;
  icon?: React.ReactNode;
};

const BADGE_TONE: Record<TabTone | "neutral", string> = {
  red: "bg-red-500/20 text-red-600 dark:text-red-300",
  amber: "bg-amber-500/20 text-amber-600 dark:text-amber-300",
  emerald: "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300",
  sky: "bg-sky-500/20 text-sky-600 dark:text-sky-300",
  violet: "bg-violet-500/20 text-violet-600 dark:text-violet-300",
  neutral: "bg-tint/10 text-muted-foreground",
};

export function TabNav({
  tabs,
  current,
  basePath,
  paramName = "tab",
}: {
  tabs: TabItem[];
  current: string;
  basePath: string;
  paramName?: string;
}) {
  return (
    <div className="border-b border-tint/10">
      <nav className="-mb-px flex flex-wrap gap-1">
        {tabs.map((t) => {
          const active = t.key === current;
          const badgeClass = t.badge ? BADGE_TONE[t.badge] : BADGE_TONE.neutral;
          return (
            <Link
              key={t.key}
              href={`${basePath}?${paramName}=${t.key}`}
              scroll={false}
              className={cn(
                "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition",
                active
                  ? "border-amber-400 text-foreground"
                  : "border-transparent text-muted-foreground hover:border-tint/20 hover:text-foreground",
              )}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.count != null && (
                <span
                  className={cn(
                    "inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
                    active ? badgeClass : "bg-tint/5 text-muted-foreground",
                  )}
                >
                  {t.count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
