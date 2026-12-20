import { ChevronsUp, ChevronUp, Equal, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// Clear, at-a-glance priority symbol for board cards.
const MAP: Record<string, { Icon: typeof ChevronUp; cls: string; label: string }> = {
  URGENT: { Icon: ChevronsUp, cls: "text-red-600 dark:text-red-400", label: "เร่งด่วน" },
  HIGH: { Icon: ChevronUp, cls: "text-amber-600 dark:text-amber-400", label: "สูง" },
  MEDIUM: { Icon: Equal, cls: "text-sky-600 dark:text-sky-400", label: "ปานกลาง" },
  LOW: { Icon: ChevronDown, cls: "text-muted-foreground", label: "ต่ำ" },
};

export function PriorityIcon({ priority, className }: { priority: string; className?: string }) {
  const m = MAP[priority] ?? MAP.MEDIUM;
  const Icon = m.Icon;
  return (
    <span title={`ความสำคัญ: ${m.label}`} className={cn("inline-flex shrink-0 items-center justify-center", m.cls)}>
      <Icon className={cn("size-3.5", className)} strokeWidth={2.75} />
    </span>
  );
}
