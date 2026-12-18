"use client";

import { ArrowUp, ArrowDown, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { TechChip, TechLogo, type AnyIcon } from "@/components/share/tech-icons";

// Shared visual primitives for the architecture-style diagrams (โครงสร้างระบบ +
// DevOps/CI-CD) so both tabs read as one design language.

export function UrlChip({ url }: { url: string }) {
  const short = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-300">
      <ExternalLink className="size-3" /> {short}
    </a>
  );
}

// A diagram node (box): brand logo OR lucide icon, title, role subtitle, tech chips, optional URL.
export function DiagramNode({ icon: Icon, logo, label, sub, accent, ring, chips = [], url }: { icon?: AnyIcon; logo?: string; label: string; sub?: string; accent: string; ring: string; chips?: string[]; url?: string | null }) {
  return (
    <div className={cn("h-full rounded-xl border bg-background/70 p-3.5 shadow-sm transition hover:border-tint/40 hover:shadow-md", ring)}>
      <div className="flex items-start gap-2.5">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg border border-tint/10 bg-tint/[0.05]", accent)}>
          {logo ? <TechLogo label={logo} className="size-5" /> : Icon ? <Icon className="size-5" /> : null}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold leading-tight text-foreground">{label}</div>
          {sub && <div className="mt-0.5 text-[11px] leading-tight text-muted-foreground">{sub}</div>}
        </div>
        {url && <div className="shrink-0"><UrlChip url={url} /></div>}
      </div>
      {chips.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {chips.map((c) => <TechChip key={c} label={c} />)}
        </div>
      )}
    </div>
  );
}

// Vertical connector with an optional label pill. `dir="both"` (default) is bidirectional
// (↑ response / ↓ request) — right for a request/response architecture wire; `dir="down"`
// is one-way — right for a forward-only process like a CI/CD pipeline.
export function DiagramConn({ label, dir = "both" }: { label?: string; dir?: "both" | "down" }) {
  return (
    <div className="flex flex-col items-center py-1" aria-hidden>
      {dir === "both" && <ArrowUp className="-mb-1 size-3.5 text-tint/55" />}
      <span className="h-3.5 w-px bg-tint/40" />
      {label && <span className="my-0.5 rounded-full border border-tint/15 bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground">{label}</span>}
      <span className="h-3.5 w-px bg-tint/40" />
      <ArrowDown className="-mt-1 size-3.5 text-tint/55" />
    </div>
  );
}
