"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

// ปุ่มคัดลอกข้อความ (ซ่อนเวลาพิมพ์ผ่านคลาส crm-no-print)
export function CopyButton({ value, className }: { value: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      title="คัดลอก"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {}
      }}
      className={cn(
        "crm-no-print inline-flex items-center gap-1 rounded border border-neutral-300 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600 transition hover:bg-neutral-100",
        className,
      )}
    >
      {done ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
      {done ? "คัดลอกแล้ว" : "คัดลอก"}
    </button>
  );
}
