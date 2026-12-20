"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { DocType, DocStatus } from "@prisma/client";
import { SearchInput } from "@/components/common/search-input";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DOC_TYPE_META, DOC_TYPE_ORDER, DOC_STATUS_META } from "@/lib/crm/crm-meta";
import { formatTHB } from "@/lib/crm/money";
import { formatThaiDateShort } from "@/lib/utils";
import { cn } from "@/lib/utils";

export type DocRow = {
  id: string;
  docType: DocType;
  status: DocStatus;
  number: string | null;
  custName: string;
  grandTotal: number;
  issueDate: string | null;
  createdAt: string;
  customerName: string | null;
};

const ALL = "__all__";
const COLS = "sm:grid-cols-[130px_110px_1fr_140px_110px_110px]";
const STATUS_ORDER: DocStatus[] = ["DRAFT", "SENT", "ACCEPTED", "PAID", "VOID"];

export function DocumentList({ documents }: { documents: DocRow[] }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<string>(ALL);
  const [status, setStatus] = useState<string>(ALL);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return documents.filter((d) => {
      if (type !== ALL && d.docType !== type) return false;
      if (status !== ALL && d.status !== status) return false;
      if (needle && !(d.number ?? "").toLowerCase().includes(needle) && !d.custName.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [documents, q, type, status]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเลขที่ / ลูกค้า…" />
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>ทุกประเภท</SelectItem>
            {DOC_TYPE_ORDER.map((t) => <SelectItem key={t} value={t}>{DOC_TYPE_META[t].short}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-8 w-32 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>ทุกสถานะ</SelectItem>
            {STATUS_ORDER.map((s) => <SelectItem key={s} value={s}>{DOC_STATUS_META[s].label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState message="ยังไม่มีเอกสาร" />
      ) : (
        <div className="overflow-hidden rounded-xl border border-tint/10">
          <div className={cn("hidden gap-3 border-b border-tint/10 bg-tint/[0.03] px-3 py-2 text-[11px] font-medium text-muted-foreground sm:grid", COLS)}>
            <div>เลขที่</div>
            <div>ประเภท</div>
            <div>ลูกค้า</div>
            <div className="text-right">ยอดรวม</div>
            <div>สถานะ</div>
            <div>วันที่</div>
          </div>
          <div className="divide-y divide-tint/5">
            {filtered.map((d) => (
              <Link
                key={d.id}
                href={`/crm/documents/${d.id}`}
                className={cn("grid grid-cols-1 gap-1.5 px-3 py-2.5 text-sm transition-colors hover:bg-tint/[0.02] sm:items-center sm:gap-3", COLS)}
              >
                <div className="font-medium text-foreground">{d.number ?? <span className="text-muted-foreground">(ร่าง)</span>}</div>
                <div className="text-xs text-muted-foreground">{DOC_TYPE_META[d.docType].short}</div>
                <div className="min-w-0 truncate text-foreground" title={d.custName}>{d.custName}</div>
                <div className="text-right tabular-nums text-foreground">{formatTHB(d.grandTotal)}</div>
                <div><StatusBadge meta={DOC_STATUS_META[d.status]} /></div>
                <div className="text-xs text-muted-foreground">{d.issueDate ? formatThaiDateShort(d.issueDate) : formatThaiDateShort(d.createdAt)}</div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
