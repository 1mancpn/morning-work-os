"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

// Floating menu rendered in a PORTAL (document.body) with position:fixed, anchored to a
// trigger element. Escapes ALL parent overflow/scroll/stacking clipping (dialogs, cards,
// overflow-x tab bars) — the recurring "dropdown โดนขอบบัง / โดน modal บัง" bug.
// Flips up when there's not enough room below, clamps to the viewport, follows the anchor
// on scroll/resize, and closes on outside-click.
export function AnchoredDropdown({
  anchorRef,
  open,
  onClose,
  children,
  className,
  align = "left",
  minWidth = 224,
  maxWidth = 360,
}: {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  align?: "left" | "right";
  minWidth?: number;
  maxWidth?: number;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const compute = () => {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const width = Math.min(Math.max(r.width, minWidth), maxWidth);
      const gap = 4;
      const belowSpace = window.innerHeight - r.bottom - 8;
      const aboveSpace = r.top - 8;
      const up = belowSpace < 240 && aboveSpace > belowSpace;
      const maxHeight = Math.max(160, Math.min(340, (up ? aboveSpace : belowSpace) - gap));
      let left = align === "right" ? r.right - width : r.left;
      left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
      setPos({ left, width, top: up ? undefined : r.bottom + gap, bottom: up ? window.innerHeight - r.top + gap : undefined, maxHeight });
    };
    compute();
    const onScroll = () => compute();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (anchorRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      onClose();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("mousedown", onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || !pos || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={menuRef}
      style={{ position: "fixed", left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
      // pointer-events-auto: Radix modal <Dialog> sets `pointer-events:none` on <body>; this
      // menu portals to body OUTSIDE DialogContent, so without this the whole panel is dead
      // (can't click items or type in the search box). Re-enable it explicitly.
      className={cn("pointer-events-auto z-[200] overflow-y-auto overscroll-contain rounded-md border border-tint/10 bg-card shadow-xl", className)}
    >
      {children}
    </div>,
    document.body,
  );
}
