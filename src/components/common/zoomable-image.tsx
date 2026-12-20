"use client";

import { useState } from "react";
import { ImageLightbox } from "@/components/common/image-lightbox";
import { cn } from "@/lib/utils";

/**
 * Shared image viewer used everywhere across the app. Clicking the thumbnail
 * opens an in-page fullscreen lightbox (with zoom + pan) instead of navigating
 * to a new browser tab. Use this for ANY clickable image (comment attachments,
 * markdown images in notes/handbook/task descriptions, etc.).
 */
export function ZoomableImage({
  src,
  alt,
  className,
  downloadName,
}: {
  src: string;
  alt?: string;
  className?: string;
  downloadName?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt ?? ""}
        loading="lazy"
        onClick={() => setOpen(true)}
        className={cn("cursor-zoom-in transition hover:brightness-110", className)}
      />
      {open && (
        <ImageLightbox
          images={[{ url: src, name: downloadName ?? alt }]}
          index={0}
          onIndexChange={() => {}}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/**
 * Drop-in `img` renderer for ReactMarkdown `components={{ img: markdownImg(...) }}`.
 * Makes markdown / raw-HTML images open in the shared lightbox.
 */
export function markdownImg(className?: string) {
  function MarkdownImg({ src, alt }: { src?: unknown; alt?: string }) {
    if (typeof src !== "string" || !src) return null;
    return <ZoomableImage src={src} alt={alt} className={className} />;
  }
  return MarkdownImg;
}
