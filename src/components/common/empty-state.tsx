import { cn } from "@/lib/utils";

// บล็อก "ยังไม่มีข้อมูล" แบบเส้นประ — รวมจากที่ก๊อปซ้ำหลายโมดูล
export function EmptyState({ message, icon: Icon, className }: { message: string; icon?: React.ElementType; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center text-sm text-muted-foreground", className)}>
      {Icon && <Icon className="size-6 text-muted-foreground/70" />}
      <span>{message}</span>
    </div>
  );
}
