"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

// ปุ่มสั่งพิมพ์ (window.print) — ซ่อนตอนพิมพ์จริงด้วย .crm-no-print
export function DocPrintButton() {
  return (
    <div className="crm-no-print sticky top-0 z-10 flex justify-end gap-2 border-b border-neutral-200 bg-white/90 px-4 py-2 backdrop-blur">
      <Button type="button" size="sm" onClick={() => window.print()}>
        <Printer className="size-4" /> พิมพ์
      </Button>
    </div>
  );
}
