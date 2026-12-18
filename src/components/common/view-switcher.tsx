"use client";

import { cn } from "@/lib/utils";

export type ViewOption<T extends string> = { key: T; label: string; icon: React.ElementType };

// Segmented control สำหรับสลับมุมมอง (ลิสต์ / Kanban / ปฏิทิน ฯลฯ)
// เดิมโค้ดนี้ถูกก๊อปซ้ำในหลายโมดูล — รวมเป็นตัวเดียวที่นี่
export function ViewSwitcher<T extends string>({ options, value, onChange, className }: { options: ViewOption<T>[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn("inline-flex rounded-lg border border-tint/10 bg-tint/[0.02] p-0.5", className)}>
      {options.map((v) => (
        <button
          key={v.key}
          type="button"
          onClick={() => onChange(v.key)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition",
            value === v.key ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground",
          )}
        >
          <v.icon className="size-3.5" /> {v.label}
        </button>
      ))}
    </div>
  );
}
