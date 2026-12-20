import type React from "react";

// ── Detail-page design system (canonical: /tasks/[id]) ───────────────────────
// Compact dark cards used across detail pages. Page wrapper = space-y-3, body =
// grid lg:grid-cols-3 gap-3 (left col-span-2). Header card: rounded-xl border
// border-tint/10 bg-tint/[0.02] p-4, title text-lg font-semibold.

// Card with a header bar + body.
export function Panel({ title, count, action, children }: { title: string; count?: number; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
      <div className="flex items-center justify-between gap-2 border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-foreground">
        <span>
          {title}
          {count != null && count > 0 && <span className="ml-1.5 font-normal text-muted-foreground">({count})</span>}
        </span>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

// Label-over-value field row.
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-sm text-foreground">{children}</div>
    </div>
  );
}
