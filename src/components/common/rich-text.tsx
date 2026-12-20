"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeRehypePlugins } from "@/lib/safe-markdown";
import { markdownImg } from "@/components/common/zoomable-image";
import { linkifyHtml } from "@/lib/tasks/desc-text";
import { cn } from "@/lib/utils";

// Renders user content that may be EITHER rich HTML (from RichEditor) or legacy plain text.
// New content from RichEditor is HTML → render as prose (markdown + raw HTML), with images
// going through the in-page lightbox (markdownImg) per the "image lightbox everywhere" rule.
// Legacy plain text (no tags) keeps its line breaks via whitespace-pre-line — fully
// backward-compatible, so existing announcements / notes / comments look unchanged.
const HTML_RE = /<\/?[a-z][\s\S]*>/i;

const proseCls =
  "prose dark:prose-invert prose-sm max-w-none prose-p:my-1.5 prose-headings:mt-2 prose-pre:bg-black/30 prose-li:my-0.5 prose-img:rounded-lg [&_mark]:rounded [&_mark]:bg-amber-300/30 [&_mark]:px-0.5 [&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pl-0 [&_ul[data-type=taskList]_li]:flex [&_ul[data-type=taskList]_li]:gap-2";

export function RichText({
  value,
  className,
  imgClassName = "my-2 max-h-96 rounded-lg border border-tint/10",
}: {
  value: string | null | undefined;
  className?: string;
  imgClassName?: string;
}) {
  const v = value ?? "";
  if (!v.trim()) return null;

  if (!HTML_RE.test(v)) {
    return <p className={cn("whitespace-pre-line", className)}>{v}</p>;
  }

  return (
    <div className={cn(proseCls, className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={safeRehypePlugins}
        components={{ img: markdownImg(imgClassName) }}
      >
        {linkifyHtml(v)}
      </ReactMarkdown>
    </div>
  );
}
