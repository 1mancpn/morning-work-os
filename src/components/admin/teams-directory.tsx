"use client";

import { useMemo, useState } from "react";
import {
  Users,
  Search,
  ListTodo,
  CheckCircle2,
  UserCog,
  UserMinus,
  ArrowUpDown,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { CreateTeamDialog } from "@/components/admin/create-team-dialog";
import { cn } from "@/lib/utils";

type Member = {
  id: string;
  name: string | null;
  image: string | null;
  active: boolean;
  role: string;
};

type Team = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: string;
  manager: { id: string; name: string | null; email: string; image: string | null } | null;
  members: Member[];
  memberCount: number;
  tasks: { total: number; done: number; inProgress: number };
};

type SortKey = "biggest" | "smallest" | "newest" | "alpha" | "productive";

export function TeamsDirectory({
  teams,
  unassignedCount,
}: {
  teams: Team[];
  unassignedCount: number;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("biggest");

  const stats = useMemo(() => {
    const totalMembers = teams.reduce((s, t) => s + t.memberCount, 0);
    const totalTasks = teams.reduce((s, t) => s + t.tasks.total, 0);
    const totalDone = teams.reduce((s, t) => s + t.tasks.done, 0);
    const withoutManager = teams.filter((t) => !t.manager).length;
    return { totalMembers, totalTasks, totalDone, withoutManager };
  }, [teams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = q
      ? teams.filter((t) =>
          [t.name, t.slug, t.description, t.manager?.name, t.manager?.email]
            .filter(Boolean)
            .some((s) => s!.toLowerCase().includes(q)),
        )
      : teams.slice();

    out.sort((a, b) => {
      switch (sort) {
        case "biggest":
          return b.memberCount - a.memberCount;
        case "smallest":
          return a.memberCount - b.memberCount;
        case "newest":
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case "alpha":
          return a.name.localeCompare(b.name, "th");
        case "productive":
          return b.tasks.done - a.tasks.done;
      }
    });
    return out;
  }, [teams, query, sort]);

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile icon={Users} label="ทีมทั้งหมด" value={teams.length} tone="text-foreground" />
        <StatTile
          icon={Users}
          label="สมาชิกรวม"
          value={stats.totalMembers}
          tone="text-emerald-600 dark:text-emerald-300"
        />
        <StatTile
          icon={ListTodo}
          label="งานทั้งหมด"
          value={stats.totalTasks}
          sub={`${stats.totalDone} เสร็จ`}
          tone="text-sky-600 dark:text-sky-300"
        />
        <StatTile
          icon={UserMinus}
          label="ยังไม่มีทีม"
          value={unassignedCount}
          tone={unassignedCount > 0 ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground"}
          sub="พนักงาน active"
        />
      </div>

      {/* Toolbar */}
      <div className="space-y-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาทีม, manager, คำอธิบาย..."
              className="pl-9"
            />
          </div>
          <CreateTeamDialog />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">
            <ArrowUpDown className="mr-1 inline size-3" />
            เรียง:
          </span>
          <SortChip value={sort} onChange={setSort} k="biggest" label="สมาชิกเยอะสุด" />
          <SortChip value={sort} onChange={setSort} k="productive" label="งานเสร็จเยอะ" />
          <SortChip value={sort} onChange={setSort} k="newest" label="สร้างล่าสุด" />
          <SortChip value={sort} onChange={setSort} k="alpha" label="A-Z" />
          <SortChip value={sort} onChange={setSort} k="smallest" label="สมาชิกน้อย" />
          <span className="ml-auto font-mono text-muted-foreground">{filtered.length} / {teams.length}</span>
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
          <Users className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            {query ? `ไม่พบทีมที่ตรงกับ "${query}"` : "ยังไม่มีทีม — สร้างทีมแรกเพื่อจัดกลุ่มพนักงาน"}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((t) => (
            <TeamCard key={t.id} t={t} />
          ))}
        </div>
      )}
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  sub?: string;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className={cn("mt-1 text-2xl font-semibold tabular-nums", tone)}>{value}</div>
      {sub && <div className="mt-0.5 text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

function SortChip<T extends string>({
  value,
  onChange,
  k,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  k: T;
  label: string;
}) {
  const active = value === k;
  return (
    <button
      type="button"
      onClick={() => onChange(k)}
      className={cn(
        "rounded-md border px-2 py-0.5 text-[11px] transition",
        active
          ? "border-tint/20 bg-tint/10 text-foreground"
          : "border-transparent text-muted-foreground hover:border-tint/10 hover:bg-tint/[0.04] hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}

function TeamCard({ t }: { t: Team }) {
  const pct = t.tasks.total > 0 ? Math.round((t.tasks.done / t.tasks.total) * 100) : 0;
  const activeMembers = t.members.filter((m) => m.active).length;
  const extra = Math.max(0, t.memberCount - t.members.length);

  return (
    <div className="group overflow-hidden rounded-xl border border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent p-5 transition hover:border-tint/20 hover:bg-tint/[0.04]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold">{t.name}</div>
          <div className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{t.slug}</div>
        </div>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
          <Users className="size-4 text-muted-foreground" />
        </div>
      </div>

      {t.description && (
        <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">{t.description}</p>
      )}

      {/* Members stack */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>สมาชิก {t.memberCount} คน</span>
          {t.memberCount > 0 && (
            <span className="tabular-nums">{activeMembers} active</span>
          )}
        </div>
        {t.members.length === 0 ? (
          <div className="rounded-lg border border-dashed border-tint/10 py-3 text-center text-[11px] text-muted-foreground">
            ยังไม่มีสมาชิก
          </div>
        ) : (
          <div className="flex items-center">
            <div className="flex -space-x-2">
              {t.members.map((m) => (
                <Avatar
                  key={m.id}
                  className={cn(
                    "size-7 ring-2 ring-zinc-950 transition",
                    !m.active && "opacity-50",
                  )}
                  title={m.name ?? ""}
                >
                  {m.image && <AvatarImage src={m.image} />}
                  <AvatarFallback className="bg-muted text-[10px]">
                    {m.name?.[0] ?? "?"}
                  </AvatarFallback>
                </Avatar>
              ))}
              {extra > 0 && (
                <div className="flex size-7 items-center justify-center rounded-full border-2 border-border bg-muted text-[10px] font-mono text-muted-foreground">
                  +{extra}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Task progress */}
      {t.tasks.total > 0 && (
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <ListTodo className="size-3" /> งาน {t.tasks.total} รายการ
            </span>
            <span className="font-mono tabular-nums">
              {t.tasks.done}/{t.tasks.total} ({pct}%)
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-tint/5">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-[width]"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {/* Manager */}
      <div className="mt-4 flex items-center gap-2 border-t border-tint/5 pt-3">
        {t.manager ? (
          <>
            <Avatar className="size-6 shrink-0">
              {t.manager.image && <AvatarImage src={t.manager.image} />}
              <AvatarFallback className="bg-muted text-[10px]">
                {t.manager.name?.[0] ?? "?"}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[11px]">
                <UserCog className="size-3 text-sky-600 dark:text-sky-400" />
                <span className="text-muted-foreground">Manager:</span>
                <span className="truncate text-foreground">{t.manager.name ?? t.manager.email}</span>
              </div>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-300/80">
            <UserCog className="size-3" />
            <span className="italic">ยังไม่มี Manager</span>
          </div>
        )}
        {t.tasks.done > 0 && (
          <CheckCircle2 className="ml-auto size-3.5 text-emerald-600 dark:text-emerald-400/70" />
        )}
      </div>
    </div>
  );
}
