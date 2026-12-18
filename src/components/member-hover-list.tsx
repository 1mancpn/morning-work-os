"use client";

import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type M = { id: string; name: string | null; image: string | null; position?: string | null };

function HoverPopup({ m, x, y }: { m: M; x: number; y: number }) {
  return (
    <div
      className="pointer-events-none fixed z-50 w-56 rounded-xl border border-tint/15 bg-card/95 p-3 shadow-2xl backdrop-blur"
      style={{
        left: typeof window !== "undefined" ? Math.min(x + 14, window.innerWidth - 236) : x + 14,
        top: typeof window !== "undefined" ? Math.min(y + 14, window.innerHeight - 90) : y + 14,
      }}
    >
      <div className="flex items-center gap-2.5">
        <Avatar className="size-9">
          {m.image && <AvatarImage src={m.image} />}
          <AvatarFallback className="bg-muted text-xs">{m.name?.[0] ?? "?"}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-foreground">{m.name ?? "ไม่ระบุ"}</div>
          <div className={cn("truncate text-[11px]", m.position ? "text-muted-foreground" : "text-muted-foreground")}>{m.position ?? "ไม่ระบุตำแหน่ง"}</div>
        </div>
      </div>
    </div>
  );
}

// Overlapping avatar stack (+N overflow) with a nice person card on hover.
export function MemberAvatarStack({ members, max = 10, size = "size-6" }: { members: M[]; max?: number; size?: string }) {
  const [hover, setHover] = useState<{ m: M; x: number; y: number } | null>(null);
  if (members.length === 0) return null;
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <>
      <div className="flex -space-x-2">
        {shown.map((m) => (
          <Avatar
            key={m.id}
            className={cn(size, "border border-black/40")}
            onMouseEnter={(e) => setHover({ m, x: e.clientX, y: e.clientY })}
            onMouseMove={(e) => setHover({ m, x: e.clientX, y: e.clientY })}
            onMouseLeave={() => setHover(null)}
          >
            {m.image && <AvatarImage src={m.image} />}
            <AvatarFallback className="bg-muted text-[9px]">{m.name?.[0] ?? "?"}</AvatarFallback>
          </Avatar>
        ))}
        {extra > 0 && (
          <span className={cn(size, "flex items-center justify-center rounded-full border border-black/40 bg-muted text-[9px] font-medium text-muted-foreground")}>+{extra}</span>
        )}
      </div>
      {hover && <HoverPopup m={hover.m} x={hover.x} y={hover.y} />}
    </>
  );
}

// A comma-separated member list where hovering a name shows a nice person card.
export function MemberHoverList({ members }: { members: M[] }) {
  const [hover, setHover] = useState<{ m: M; x: number; y: number } | null>(null);
  if (members.length === 0) return null;
  return (
    <>
      <p className="truncate text-[11px] text-muted-foreground">
        {members.map((m, i) => (
          <span
            key={m.id}
            onMouseEnter={(e) => setHover({ m, x: e.clientX, y: e.clientY })}
            onMouseMove={(e) => setHover({ m, x: e.clientX, y: e.clientY })}
            onMouseLeave={() => setHover(null)}
            className="cursor-default transition-colors hover:text-foreground"
          >
            {m.name ?? "ไม่ระบุ"}{i < members.length - 1 ? ", " : ""}
          </span>
        ))}
      </p>
      {hover && (
        <div
          className="pointer-events-none fixed z-50 w-56 rounded-xl border border-tint/15 bg-card/95 p-3 shadow-2xl backdrop-blur"
          style={{
            left: typeof window !== "undefined" ? Math.min(hover.x + 14, window.innerWidth - 236) : hover.x + 14,
            top: typeof window !== "undefined" ? Math.min(hover.y + 14, window.innerHeight - 90) : hover.y + 14,
          }}
        >
          <div className="flex items-center gap-2.5">
            <Avatar className="size-9">
              {hover.m.image && <AvatarImage src={hover.m.image} />}
              <AvatarFallback className="bg-muted text-xs">{hover.m.name?.[0] ?? "?"}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-foreground">{hover.m.name ?? "ไม่ระบุ"}</div>
              <div className={cn("truncate text-[11px]", hover.m.position ? "text-muted-foreground" : "text-muted-foreground")}>
                {hover.m.position ?? "ไม่ระบุตำแหน่ง"}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
