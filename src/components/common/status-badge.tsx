import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// ป้ายสถานะจาก meta (ใช้กับ STATUS_META ของ content/recruit/ฯลฯ)
export function StatusBadge({ meta, className }: { meta: { label: string; cls: string }; className?: string }) {
  return (
    <Badge variant="outline" className={cn(meta.cls, className)}>
      {meta.label}
    </Badge>
  );
}
