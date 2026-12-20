"use client";

import { useState } from "react";
import { ZoomIn } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function AvatarZoom({
  src,
  fallback,
  name,
  className,
  fallbackClassName,
}: {
  src: string | null | undefined;
  fallback: string;
  name?: string | null;
  className?: string;
  fallbackClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const hasImage = !!src;

  return (
    <>
      <button
        type="button"
        onClick={() => hasImage && setOpen(true)}
        disabled={!hasImage}
        aria-label={hasImage ? `ดูรูป ${name ?? "โปรไฟล์"} ขนาดเต็ม` : undefined}
        className={cn(
          "group relative rounded-full outline-none",
          hasImage
            ? "cursor-zoom-in transition hover:ring-emerald-400/50 focus-visible:ring-2 focus-visible:ring-emerald-400"
            : "cursor-default",
        )}
      >
        <Avatar className={className}>
          {src && <AvatarImage src={src} />}
          <AvatarFallback className={fallbackClassName}>{fallback}</AvatarFallback>
        </Avatar>
        {hasImage && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/0 opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
            <ZoomIn className="size-6 text-foreground drop-shadow" />
          </span>
        )}
      </button>

      {hasImage && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent aria-describedby={undefined} className="max-w-2xl border-tint/10 bg-card/95 p-2 sm:p-3">
            <DialogTitle className="sr-only">{name ?? "รูปโปรไฟล์"}</DialogTitle>
            <img
              src={src && /^https?:/i.test(src) ? `/_next/image?url=${encodeURIComponent(src)}&w=640&q=90` : src}
              alt={name ?? "รูปโปรไฟล์"}
              className="mx-auto max-h-[80vh] w-auto rounded-lg object-contain"
            />
            {name && (
              <div className="pb-1 pt-2 text-center text-sm text-muted-foreground">{name}</div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
