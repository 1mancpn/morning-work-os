"use client";

import { useState } from "react";
import { Download, FileText, Play } from "lucide-react";
import { ImageLightbox } from "@/components/common/image-lightbox";

type Attachment = {
  id: string;
  filename: string;
  mimeType: string | null;
  size: number | null;
  isImage: boolean;
  isVideo: boolean;
};

function humanSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function TaskAttachmentGallery({ attachments }: { attachments: Attachment[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  const images = attachments.filter((a) => a.isImage);
  const videos = attachments.filter((a) => a.isVideo);
  const files = attachments.filter((a) => !a.isImage && !a.isVideo);
  const openIndex = images.findIndex((a) => a.id === openId);

  return (
    <>
      <div className="space-y-4">
        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {images.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setOpenId(a.id)}
                className="group relative aspect-square overflow-hidden rounded-lg border border-tint/10 bg-tint/[0.02] transition hover:border-tint/20"
              >
                <img
                  src={`/api/task-attachments/${a.id}`}
                  alt={a.filename}
                  loading="lazy"
                  className="size-full object-cover transition group-hover:scale-105"
                />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 text-left text-[10px] text-muted-foreground">
                  <span className="block truncate">{a.filename}</span>
                  {a.size && <span className="text-muted-foreground">{humanSize(a.size)}</span>}
                </span>
              </button>
            ))}
          </div>
        )}

        {videos.length > 0 && (
          <div className="space-y-2">
            {videos.map((a) => (
              <div
                key={a.id}
                className="overflow-hidden rounded-lg border border-tint/10 bg-black/40"
              >
                <video
                  src={`/api/task-attachments/${a.id}`}
                  controls
                  preload="metadata"
                  className="max-h-[480px] w-full"
                >
                  <track kind="captions" />
                </video>
                <div className="flex items-center justify-between gap-2 border-t border-tint/5 px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Play className="size-3" /> {a.filename}
                  </span>
                  {a.size && <span className="text-muted-foreground">{humanSize(a.size)}</span>}
                </div>
              </div>
            ))}
          </div>
        )}

        {files.length > 0 && (
          <ul className="divide-y divide-tint/5 overflow-hidden rounded-lg border border-tint/10 bg-tint/[0.02]">
            {files.map((a) => (
              <li key={a.id}>
                <a
                  href={`/api/task-attachments/${a.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 px-3 py-2.5 text-sm transition hover:bg-tint/[0.04]"
                >
                  <FileText className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate text-foreground">{a.filename}</span>
                  {a.size && (
                    <span className="shrink-0 text-xs text-muted-foreground">{humanSize(a.size)}</span>
                  )}
                  <Download className="size-3.5 shrink-0 text-muted-foreground" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Full lightbox — zoom (wheel/buttons/double-click), pan, swipe between images */}
      {openId && openIndex >= 0 && (
        <ImageLightbox
          images={images.map((a) => ({ url: `/api/task-attachments/${a.id}`, name: a.filename }))}
          index={openIndex}
          onIndexChange={(i) => setOpenId(images[i]?.id ?? null)}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}
