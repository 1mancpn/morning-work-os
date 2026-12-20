"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut, RotateCcw, Download } from "lucide-react";
import { cn } from "@/lib/utils";

export type LightboxImage = { url: string; name?: string };

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const SWIPE_THRESHOLD = 60; // px to trigger prev/next when not zoomed

/**
 * Shared fullscreen image gallery. Swipe / arrow-key between images, zoom with
 * the buttons, mouse wheel, or double-click; pan by dragging when zoomed.
 * Rendered into a portal so it overlays everything regardless of parent stacking.
 */
export function ImageLightbox({
  images,
  index,
  onIndexChange,
  onClose,
}: {
  images: LightboxImage[];
  index: number;
  onIndexChange: (i: number) => void;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => setMounted(true), []);

  const current = images[index];
  const hasMany = images.length > 1;

  const reset = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const go = useCallback(
    (dir: number) => {
      if (!hasMany) return;
      const next = (index + dir + images.length) % images.length;
      onIndexChange(next);
      reset();
    },
    [hasMany, index, images.length, onIndexChange, reset],
  );

  const zoomBy = useCallback((delta: number) => {
    setScale((s) => {
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, +(s + delta).toFixed(2)));
      if (next === MIN_SCALE) setOffset({ x: 0, y: 0 });
      return next;
    });
  }, []);

  // reset zoom whenever the shown image changes
  useEffect(() => reset(), [index, reset]);

  // lock body scroll while open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // keyboard controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "+" || e.key === "=") zoomBy(0.5);
      else if (e.key === "-" || e.key === "_") zoomBy(-0.5);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, zoomBy, onClose]);

  if (!mounted || !current) return null;

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 0.3 : -0.3);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (scale <= 1) return;
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setOffset({ x: drag.current.ox + (e.clientX - drag.current.x), y: drag.current.oy + (e.clientY - drag.current.y) });
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (scale > 1 || e.touches.length !== 1) return;
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
    touch.current = null;
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black/90 backdrop-blur-sm"
      onClick={onClose}
    >
      {/* top bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-2.5 text-foreground" onClick={(e) => e.stopPropagation()}>
        <span className="truncate text-xs text-muted-foreground">
          {hasMany && <span className="mr-2 font-mono text-muted-foreground">{index + 1} / {images.length}</span>}
          {current.name}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => zoomBy(-0.5)} disabled={scale <= MIN_SCALE} className="rounded-md p-1.5 hover:bg-tint/10 disabled:opacity-30" aria-label="ซูมออก"><ZoomOut className="size-4" /></button>
          <span className="w-10 text-center font-mono text-[11px] text-muted-foreground">{Math.round(scale * 100)}%</span>
          <button type="button" onClick={() => zoomBy(0.5)} disabled={scale >= MAX_SCALE} className="rounded-md p-1.5 hover:bg-tint/10 disabled:opacity-30" aria-label="ซูมเข้า"><ZoomIn className="size-4" /></button>
          <button type="button" onClick={reset} disabled={scale === 1 && offset.x === 0 && offset.y === 0} className="rounded-md p-1.5 hover:bg-tint/10 disabled:opacity-30" aria-label="รีเซ็ต"><RotateCcw className="size-4" /></button>
          <a href={current.url} download={current.name} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="rounded-md p-1.5 hover:bg-tint/10" aria-label="ดาวน์โหลด"><Download className="size-4" /></a>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 hover:bg-tint/10" aria-label="ปิด"><X className="size-4" /></button>
        </div>
      </div>

      {/* stage */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden" onWheel={onWheel}>
        {hasMany && (
          <button type="button" onClick={(e) => { e.stopPropagation(); go(-1); }}
            className="absolute left-2 z-10 rounded-full bg-tint/5 p-2 text-foreground backdrop-blur transition hover:bg-tint/15 sm:left-4" aria-label="รูปก่อนหน้า">
            <ChevronLeft className="size-6" />
          </button>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current.url}
          alt={current.name ?? ""}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => { e.stopPropagation(); if (scale > 1) reset(); else setScale(2); }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          draggable={false}
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`, cursor: scale > 1 ? (drag.current ? "grabbing" : "grab") : "zoom-in" }}
          className={cn("max-h-full max-w-full touch-none select-none object-contain", !drag.current && "transition-transform duration-150")}
        />
        {hasMany && (
          <button type="button" onClick={(e) => { e.stopPropagation(); go(1); }}
            className="absolute right-2 z-10 rounded-full bg-tint/5 p-2 text-foreground backdrop-blur transition hover:bg-tint/15 sm:right-4" aria-label="รูปถัดไป">
            <ChevronRight className="size-6" />
          </button>
        )}
      </div>

      {/* thumbnail strip */}
      {hasMany && (
        <div className="flex shrink-0 items-center justify-center gap-1.5 overflow-x-auto px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
          {images.map((img, i) => (
            <button key={img.url + i} type="button" onClick={() => { onIndexChange(i); reset(); }}
              className={cn("size-12 shrink-0 overflow-hidden rounded-md border-2 transition", i === index ? "border-sky-400" : "border-transparent opacity-50 hover:opacity-100")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
