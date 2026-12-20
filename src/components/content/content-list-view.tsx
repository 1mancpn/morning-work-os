"use client";

import Link from "next/link";
import { Pencil, Trash2, Play, Send } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { StatusBadge } from "@/components/common/status-badge";
import { ChannelTag, dm, effDate } from "@/components/content/content-card-bits";
import type { Content } from "@/components/content/content-dialog";
import { STATUS_META } from "@/lib/content/meta";
import { cn } from "@/lib/utils";

const COLS = "sm:grid-cols-[1fr_170px_160px_130px_56px]";

export function ContentListView({ items, onEdit, onDelete }: { items: Content[]; onEdit: (c: Content) => void; onDelete: (c: Content) => void }) {
  if (items.length === 0) return <EmptyState message="ยังไม่มีคอนเทนต์" />;
  const sorted = [...items].sort((a, b) => {
    const da = effDate(a), db = effDate(b);
    if (da && db) return new Date(db).getTime() - new Date(da).getTime(); // newest/upcoming first
    if (da) return -1;
    if (db) return 1;
    return 0;
  });
  return (
    <div className="overflow-hidden rounded-xl border border-tint/10">
      <div className={cn("hidden gap-3 border-b border-tint/10 bg-tint/[0.03] px-3 py-2 text-[11px] font-medium text-muted-foreground sm:grid", COLS)}>
        <div>คอนเทนต์</div>
        <div>ช่องทาง</div>
        <div>วันที่</div>
        <div>สถานะ</div>
        <div className="text-right">จัดการ</div>
      </div>
      <div className="divide-y divide-tint/5">
        {sorted.map((c) => (
          <div key={c.id} className={cn("group grid grid-cols-1 gap-1.5 px-3 py-2.5 transition-colors hover:bg-tint/[0.02] sm:items-center sm:gap-3", COLS)}>
            <div className="min-w-0">
              <Link href={`/content/${c.id}`} className="flex items-center gap-2 text-sm text-foreground hover:text-foreground">
                <span className={cn("size-2 shrink-0 rounded-full", STATUS_META[c.status].dot)} />
                <span className="truncate hover:underline" title={c.title}>{c.title}</span>
              </Link>
              {c.brief && <p className="mt-0.5 truncate pl-4 text-[11px] text-muted-foreground" title={c.brief}>{c.brief}</p>}
            </div>
            <div className="pl-4 text-[11px] sm:pl-0"><ChannelTag c={c} /></div>
            <div className="flex flex-col gap-0.5 pl-4 text-[11px] sm:pl-0">
              {c.publishAt && <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-300"><Send className="size-3" /> ลง {dm(c.publishAt)}</span>}
              {c.startAt && <span className="inline-flex items-center gap-1 text-muted-foreground"><Play className="size-2.5" /> เริ่ม {dm(c.startAt)}</span>}
              {!c.publishAt && !c.startAt && <span className="text-muted-foreground">—</span>}
            </div>
            <div className="pl-4 sm:pl-0">
              <StatusBadge meta={STATUS_META[c.status]} />
            </div>
            <div className="flex items-center gap-1 pl-3 sm:justify-end sm:pl-0 sm:opacity-0 sm:transition group-hover:sm:opacity-100">
              <button type="button" onClick={() => onEdit(c)} className="rounded p-1 text-muted-foreground hover:text-foreground"><Pencil className="size-3.5" /></button>
              <button type="button" onClick={() => onDelete(c)} className="rounded p-1 text-muted-foreground hover:text-red-600 dark:text-red-400"><Trash2 className="size-3.5" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
