"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { PageEditorDialog } from "@/components/handbook/page-editor-dialog";

type PageNode = {
  id: string;
  title: string;
  slug: string;
  icon: string | null;
  parentId: string | null;
};

export function HandbookSidebar({ pages, isAdmin }: { pages: PageNode[]; isAdmin?: boolean }) {
  const params = useParams();
  const currentSlug = decodeURIComponent((params?.slug as string) ?? "");

  const byParent = new Map<string | null, PageNode[]>();
  for (const p of pages) {
    const key = p.parentId;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key)!.push(p);
  }

  const roots = byParent.get(null) ?? [];

  return (
    <aside className="hidden w-60 shrink-0 lg:block">
      <div className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto">
        <div className="mb-3 flex items-center justify-between px-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Handbook
          </span>
          {isAdmin && (
            <PageEditorDialog
              mode="create"
              trigger={
                <button
                  title="สร้างหน้าใหม่"
                  className="flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-tint/5 hover:text-foreground"
                >
                  <Plus className="size-3.5" />
                </button>
              }
            />
          )}
        </div>
        <nav className="space-y-0.5">
          {roots.map((p) => (
            <TreeNode key={p.id} node={p} byParent={byParent} currentSlug={currentSlug} depth={0} />
          ))}
        </nav>
      </div>
    </aside>
  );
}

function TreeNode({
  node,
  byParent,
  currentSlug,
  depth,
}: {
  node: PageNode;
  byParent: Map<string | null, PageNode[]>;
  currentSlug: string;
  depth: number;
}) {
  const children = byParent.get(node.id) ?? [];
  const hasChildren = children.length > 0;
  const [open, setOpen] = useState(depth === 0);
  const active = currentSlug === node.slug;

  return (
    <div>
      <div className="flex items-center">
        {hasChildren ? (
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground"
            aria-label={open ? "Collapse" : "Expand"}
          >
            <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
          </button>
        ) : (
          <span className="w-5" />
        )}
        <Link
          href={`/handbook/${encodeURIComponent(node.slug)}`}
          className={cn(
            "min-w-0 flex-1 truncate rounded-md px-2 py-1 text-sm transition-colors",
            active ? "text-foreground font-medium" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {node.title}
        </Link>
      </div>
      {hasChildren && open && (
        <div className="ml-[14px] border-l border-tint/5 pl-1.5">
          {children.map((c) => (
            <TreeNode key={c.id} node={c} byParent={byParent} currentSlug={currentSlug} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}
