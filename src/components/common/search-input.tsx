"use client";

import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

// ช่องค้นหาพร้อมไอคอน + ปุ่มล้าง — รวมจากที่ก๊อปซ้ำใน content/recruit manager
export function SearchInput({ value, onChange, placeholder = "ค้นหา…", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "h-8 w-44 rounded-md border border-tint/10 bg-tint/5 pl-7 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:border-sky-400/40 focus:outline-none",
          className,
        )}
      />
      {value && (
        <button type="button" onClick={() => onChange("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="ล้างค้นหา">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
