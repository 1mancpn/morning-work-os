"use client";

import { Lock, Maximize2, Minimize2 } from "lucide-react";
import { LiveBadge, ShareThemeToggle } from "@/components/share/share-bits";
import { ShareQrButton } from "@/components/share/share-qr-button";

export function ShareTopBar({ canEdit, label, fetchedAt, wide, onToggleWide }: { canEdit: boolean; label: string | null; fetchedAt: string; wide?: boolean; onToggleWide?: () => void }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        <Lock className="size-3.5 shrink-0" />
        <span className="truncate">{canEdit ? "ลิงก์แชร์ · แก้ไขได้" : "ลิงก์แชร์ · ดูอย่างเดียว"}</span>
        {label && <span className="hidden rounded-full border border-tint/10 bg-tint/5 px-2 py-0.5 sm:inline">{label}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <LiveBadge fetchedAt={fetchedAt} />
        <ShareQrButton name={label} />
        {onToggleWide && (
          <button
            type="button"
            onClick={onToggleWide}
            aria-label={wide ? "ย่อความกว้าง" : "ขยายเต็มจอ"}
            title={wide ? "ย่อความกว้าง" : "ขยายเต็มจอ"}
            className="hidden size-9 items-center justify-center rounded-lg border border-tint/10 text-muted-foreground transition hover:bg-tint/5 hover:text-foreground sm:inline-flex"
          >
            {wide ? <Minimize2 className="size-[18px]" /> : <Maximize2 className="size-[18px]" />}
          </button>
        )}
        <ShareThemeToggle />
      </div>
    </div>
  );
}
