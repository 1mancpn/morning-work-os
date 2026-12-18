import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  trend,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  trend?: string;
  icon?: React.ElementType;
  tone?: "neutral" | "success" | "warning" | "danger";
}) {
  const tones = {
    neutral: "text-muted-foreground",
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    danger: "text-red-600 dark:text-red-400",
  };
  return (
    <div className="group relative overflow-hidden rounded-xl border border-tint/10 bg-gradient-to-b from-tint/[0.04] to-transparent p-5 transition-colors hover:border-tint/20">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        {Icon && (
          <div className="flex size-8 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
            <Icon className={cn("size-4", tones[tone])} />
          </div>
        )}
      </div>
      <div className="mt-3 text-3xl font-semibold tabular-nums">{value}</div>
      {trend && <div className={cn("mt-1 text-xs", tones[tone])}>{trend}</div>}
    </div>
  );
}
