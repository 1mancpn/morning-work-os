"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Users, Phone, Briefcase, UserRound } from "lucide-react";
import { SearchInput } from "@/components/common/search-input";
import { UserAvatar } from "@/components/common/user-avatar";
import { CustomerDialog, type CustomerInput, type UserLite } from "@/components/crm/customers/customer-dialog";
import { sourceLabel, sourceDot } from "@/lib/crm/crm-meta";
import { cn } from "@/lib/utils";

export type CustomerCard = CustomerInput & {
  owner: UserLite | null;
  _count: { deals: number; contacts: number; supportCases: number };
};

export function CustomerManager({ customers, users }: { customers: CustomerCard[]; users: UserLite[] }) {
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter((c) =>
      [c.name, c.legalName, c.phone, c.taxId, c.email].some(
        (f) => typeof f === "string" && f.toLowerCase().includes(term),
      ),
    );
  }, [customers, q]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="ค้นหาชื่อ / เบอร์ / เลขภาษี…" />
        <span className="text-xs text-muted-foreground">{filtered.length} ราย</span>
        <div className="ml-auto">
          <CustomerDialog mode="create" users={users} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
          <Users className="size-8 text-muted-foreground/60" />
          <p className="text-sm text-muted-foreground">{q.trim() ? "ไม่พบลูกค้าที่ค้นหา" : "ยังไม่มีลูกค้า กดปุ่ม “เพิ่มลูกค้า” เพื่อเริ่มต้น"}</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <Link
              key={c.id}
              href={`/crm/customers/${c.id}`}
              className="group flex flex-col gap-3 rounded-2xl border border-tint/10 bg-tint/[0.02] p-4 transition hover:bg-tint/5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-medium text-foreground group-hover:text-sky-600 dark:group-hover:text-sky-300">{c.name}</div>
                  {(c.legalName || c.taxId) && (
                    <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {c.legalName ?? ""}{c.legalName && c.taxId ? " · " : ""}{c.taxId ? `เลขภาษี ${c.taxId}` : ""}
                    </div>
                  )}
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-tint/10 bg-tint/5 px-2 py-0.5 text-[11px] text-muted-foreground">
                  <span className={cn("size-1.5 rounded-full", sourceDot(c.source))} /> {sourceLabel(c.source)}
                </span>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1"><Briefcase className="size-3" /> {c._count.deals} ดีล</span>
                  <span className="inline-flex items-center gap-1"><Users className="size-3" /> {c._count.contacts} ผู้ติดต่อ</span>
                  {c.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3" /> {c.phone}</span>}
                </div>
                {c.owner ? (
                  <UserAvatar user={c.owner} className="size-5" fallbackClassName="text-[8px]" />
                ) : (
                  <UserRound className="size-4 text-muted-foreground/50" />
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
