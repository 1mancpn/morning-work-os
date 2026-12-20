"use client";

import { useState, useRef, useEffect } from "react";
import { useTheme } from "next-themes";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeRehypePlugins } from "@/lib/safe-markdown";
import { Sun, Moon, Maximize2, Minimize2, CalendarClock, MapPin, Video } from "lucide-react";
import { markdownImg } from "@/components/common/zoomable-image";
import { formatThaiDate } from "@/lib/utils";

// Public, read-only meeting note for customers (opened via a project share token).
// No login. Supports a light/dark toggle and a fullscreen toggle.
export function ShareMeetingNote({
  projectName,
  logo,
  color,
  title,
  date,
  content,
  mode,
}: {
  projectName: string;
  logo: string | null;
  color: string | null;
  title: string;
  date: string;
  content: string;
  mode?: string | null;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [fs, setFs] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onFs = () => setFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const isDark = resolvedTheme === "dark";
  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else rootRef.current?.requestFullscreen?.();
  };

  return (
    <div ref={rootRef} className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-tint/10 bg-background/80 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="size-7 shrink-0 rounded-md border border-tint/10 object-contain" />
          ) : (
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: color ?? "#a1a1aa" }} />
          )}
          <span className="truncate text-sm font-semibold">{projectName}</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">· บันทึกการประชุม</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {mounted && (
            <button type="button" onClick={() => setTheme(isDark ? "light" : "dark")} className="rounded-md p-2 text-muted-foreground transition hover:bg-tint/10 hover:text-foreground" aria-label="สลับโหมดมืด/สว่าง" title="สลับโหมดมืด/สว่าง">
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
          )}
          <button type="button" onClick={toggleFs} className="rounded-md p-2 text-muted-foreground transition hover:bg-tint/10 hover:text-foreground" aria-label="เต็มจอ" title="ขยาย/หุบเต็มจอ">
            {fs ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-semibold text-foreground">{title || "การประชุม"}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="size-4 text-sky-600 dark:text-sky-300" />
            {date ? formatThaiDate(new Date(date)) : "ไม่ระบุวันที่"}
          </span>
          {mode === "online" && <span className="inline-flex items-center gap-1.5"><Video className="size-4 text-violet-600 dark:text-violet-300" /> ออนไลน์</span>}
          {mode === "onsite" && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4 text-emerald-600 dark:text-emerald-300" /> ออนไซต์</span>}
        </div>

        <div className="prose dark:prose-invert prose-sm mt-5 max-w-none break-words [overflow-wrap:anywhere]">
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={safeRehypePlugins} components={{ img: markdownImg("my-2 max-h-[70vh] rounded-lg border border-tint/10") }}>
            {content || "—"}
          </ReactMarkdown>
        </div>
      </main>
    </div>
  );
}
