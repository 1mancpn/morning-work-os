"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { List, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

export function ViewToggle() {
  const pathname = usePathname();
  const params = useSearchParams();
  const view = params.get("view") ?? "list";

  const make = (v: string) => {
    const q = new URLSearchParams(params.toString());
    if (v === "list") q.delete("view");
    else q.set("view", v);
    const s = q.toString();
    return `${pathname}${s ? `?${s}` : ""}`;
  };

  return (
    <div className="inline-flex rounded-lg border border-tint/10 bg-tint/5 p-0.5">
      <Link
        href={make("list")}
        className={cn(
          "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition-colors",
          view === "list" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <List className="size-3.5" /> List
      </Link>
      <Link
        href={make("kanban")}
        className={cn(
          "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition-colors",
          view === "kanban" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <LayoutGrid className="size-3.5" /> Kanban
      </Link>
    </div>
  );
}
