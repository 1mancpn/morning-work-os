"use client";

import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type MentionPerson = { id: string; name: string | null; email: string; image: string | null };

type Pos = { left: number; width: number; top?: number; bottom?: number };

// Textarea with an "@" autocomplete that suggests people (project members). Picking
// one inserts "@<firstname> " — which the server-side resolveMentions matches by
// name/email prefix and turns into a bell + dashboard notification.
//
// The suggestion list renders in a PORTAL with position:fixed so it can't be clipped
// or hidden by a parent dialog's overflow/stacking context (e.g. the task quick-view modal).
export function MentionTextarea({
  value,
  onChange,
  people,
  placeholder,
  rows = 3,
  className,
  autoFocus,
  onKeyDown,
}: {
  value: string;
  onChange: (v: string) => void;
  people: MentionPerson[];
  placeholder?: string;
  rows?: number;
  className?: string;
  autoFocus?: boolean;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [query, setQuery] = useState("");
  const [start, setStart] = useState(0); // index of the "@" being typed
  const [hi, setHi] = useState(0);

  const matches = open
    ? people
        .filter((p) => {
          const q = query.toLowerCase();
          return !q || (p.name ?? "").toLowerCase().includes(q) || p.email.toLowerCase().includes(q);
        })
        .slice(0, 6)
    : [];

  // วางตำแหน่ง dropdown แบบ fixed อิงกล่องข้อความ — เด้งขึ้นบนถ้าด้านล่างไม่พอ
  const computePos = () => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 224), 320);
    const below = window.innerHeight - rect.bottom;
    const up = below < 260 && rect.top > below;
    setPos({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      width,
      top: up ? undefined : rect.bottom + 4,
      bottom: up ? window.innerHeight - rect.top + 4 : undefined,
    });
  };

  // ปรับตำแหน่งตามการเลื่อน/ปรับขนาดจอ ขณะเมนูเปิด (capture จับ scroll ของ container ด้านในด้วย)
  useEffect(() => {
    if (!open) return;
    computePos();
    const h = () => computePos();
    window.addEventListener("scroll", h, true);
    window.addEventListener("resize", h);
    return () => { window.removeEventListener("scroll", h, true); window.removeEventListener("resize", h); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Detect an active "@token" immediately before the caret.
  const detect = (text: string, caret: number) => {
    if (people.length === 0) { setOpen(false); return; }
    const before = text.slice(0, caret);
    const m = before.match(/(?:^|\s)@([^\s@]{0,40})$/);
    if (m) {
      setStart(caret - m[1].length - 1);
      setQuery(m[1]);
      computePos();
      setOpen(true);
      setHi(0);
    } else {
      setOpen(false);
    }
  };

  const choose = (p: MentionPerson) => {
    const token = (p.name ?? p.email.split("@")[0]).trim().split(/\s+/)[0]; // first token resolves cleanly
    const caret = ref.current?.selectionStart ?? value.length;
    const next = `${value.slice(0, start)}@${token} ${value.slice(caret)}`;
    onChange(next);
    setOpen(false);
    const newPos = start + token.length + 2;
    requestAnimationFrame(() => {
      const el = ref.current;
      if (el) { el.focus(); el.setSelectionRange(newPos, newPos); }
    });
  };

  return (
    <div className="relative">
      <Textarea
        ref={ref}
        value={value}
        onChange={(e) => { onChange(e.target.value); detect(e.target.value, e.target.selectionStart ?? e.target.value.length); }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        placeholder={placeholder}
        rows={rows}
        autoFocus={autoFocus}
        className={className}
        onKeyDown={(e) => {
          if (open && matches.length > 0) {
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => (h + 1) % matches.length); return; }
            if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => (h - 1 + matches.length) % matches.length); return; }
            if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); choose(matches[hi]); return; }
            if (e.key === "Escape") { e.preventDefault(); setOpen(false); return; }
          }
          onKeyDown?.(e);
        }}
      />
      {open && matches.length > 0 && pos && typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed z-[200] overflow-hidden rounded-lg border border-tint/10 bg-card shadow-xl"
            style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width }}
          >
            {matches.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); choose(p); }}
                onMouseEnter={() => setHi(i)}
                className={cn("flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[13px] transition", i === hi ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5")}
              >
                <Avatar className="size-6 shrink-0">
                  {p.image && <AvatarImage src={p.image} />}
                  <AvatarFallback className="bg-muted text-[9px]">{(p.name ?? p.email)[0]?.toUpperCase()}</AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate">{p.name ?? p.email}</span>
                  {p.name && <span className="truncate text-[10px] text-muted-foreground">{p.email}</span>}
                </span>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
