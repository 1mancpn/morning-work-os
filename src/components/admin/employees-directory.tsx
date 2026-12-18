"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  Search,
  Briefcase,
  Building2,
  Phone,
  Hash,
  MessageCircle,
  Cake,
  CalendarDays,
  ArrowRight,
  Crown,
  Shield,
  UserCog,
  User as UserIcon,
  LayoutGrid,
  List as ListIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserRowActions } from "@/components/admin/user-row-actions";
import { cn, formatThaiDate } from "@/lib/utils";
import type { Role, UserStatus } from "@prisma/client";

type Employee = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: Role;
  status: UserStatus;
  position: string | null;
  department: string | null;
  phone: string | null;
  employeeId: string | null;
  startDate: string | null;
  birthday: string | null;
  lineLinked: boolean;
  active: boolean;
  approvalRequestedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  team: { id: string; name: string } | null;
  tasksDone: number;
  checkIns: number;
};

const ROLE_META: Record<Role, { label: string; icon: React.ElementType; tone: string; chip: string }> = {
  CEO: {
    label: "CEO",
    icon: Crown,
    tone: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200",
    chip: "text-amber-600 dark:text-amber-300",
  },
  ADMIN: {
    label: "Admin",
    icon: Shield,
    tone: "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-200",
    chip: "text-purple-300",
  },
  MANAGER: {
    label: "Manager",
    icon: UserCog,
    tone: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200",
    chip: "text-sky-600 dark:text-sky-300",
  },
  EMPLOYEE: {
    label: "Employee",
    icon: UserIcon,
    tone: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
    chip: "text-muted-foreground",
  },
};

const ROLE_ORDER: Role[] = ["CEO", "ADMIN", "MANAGER", "EMPLOYEE"];

type StatusFilter = "all" | "active" | "inactive" | "pending";
type RoleFilter = "all" | Role;

export function EmployeesDirectory({
  users,
  teams,
  departments,
  currentUserId,
}: {
  users: Employee[];
  teams: { id: string; name: string }[];
  departments: string[];
  currentUserId: string;
}) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<RoleFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [teamId, setTeamId] = useState<string>("all");
  const [dept, setDept] = useState<string>("all");
  const [view, setView] = useState<"grid" | "table">("grid");
  useEffect(() => { const v = localStorage.getItem("people-view"); if (v === "grid" || v === "table") setView(v); }, []);
  const changeView = (v: "grid" | "table") => { setView(v); try { localStorage.setItem("people-view", v); } catch {} };

  // some employees may carry a free-text department not in the active master list —
  // surface those too so they remain filterable
  const deptOptions = useMemo(() => {
    const set = new Set(departments);
    let hasNone = false;
    for (const u of users) {
      const d = u.department?.trim();
      if (d) set.add(d);
      else hasNone = true;
    }
    const list = Array.from(set).sort((a, b) => a.localeCompare(b, "th"));
    return { list, hasNone };
  }, [departments, users]);

  const stats = useMemo(() => {
    const active = users.filter((u) => u.active && u.status === "APPROVED").length;
    const inactive = users.filter((u) => !u.active && u.status === "APPROVED").length;
    const pendingRequested = users.filter(
      (u) => u.status === "PENDING" && u.approvalRequestedAt,
    ).length;
    const byRole = ROLE_ORDER.reduce<Record<Role, number>>((acc, r) => {
      acc[r] = users.filter((u) => u.role === r && u.status === "APPROVED").length;
      return acc;
    }, {} as Record<Role, number>);
    return { total: users.length, active, inactive, pendingRequested, byRole };
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (role !== "all" && u.role !== role) return false;
      if (status === "active" && !(u.active && u.status === "APPROVED")) return false;
      if (status === "inactive" && !(!u.active && u.status === "APPROVED")) return false;
      if (status === "pending" && u.status !== "PENDING") return false;
      if (teamId !== "all") {
        if (teamId === "__none__" ? u.team !== null : u.team?.id !== teamId) return false;
      }
      if (dept !== "all") {
        const d = u.department?.trim() || "";
        if (dept === "__none__" ? d !== "" : d !== dept) return false;
      }
      if (!q) return true;
      return [
        u.name,
        u.email,
        u.position,
        u.department,
        u.employeeId,
        u.phone,
        u.team?.name,
      ]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(q));
    });
  }, [users, query, role, status, teamId, dept]);

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatTile icon={Users} label="ทั้งหมด" value={stats.total} tone="text-foreground" />
        <StatTile
          icon={UserCheck}
          label="Active"
          value={stats.active}
          tone="text-emerald-600 dark:text-emerald-300"
        />
        <StatTile
          icon={UserX}
          label="Inactive"
          value={stats.inactive}
          tone="text-muted-foreground"
        />
        <Link href="/admin/approvals" className="group">
          <StatTile
            icon={Clock}
            label="รออนุมัติ"
            value={stats.pendingRequested}
            tone={stats.pendingRequested > 0 ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground"}
            hint={stats.pendingRequested > 0 ? "คลิกเพื่อไปอนุมัติ →" : undefined}
            interactive
          />
        </Link>
        <RoleBreakdown stats={stats} />
      </div>

      {/* Toolbar */}
      <div className="space-y-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อ อีเมล ตำแหน่ง รหัสพนักงาน..."
              className="pl-9"
            />
          </div>
          {deptOptions.list.length > 0 && (
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger size="sm" className="h-9 bg-tint/[0.04] text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ทุกแผนก</SelectItem>
                {deptOptions.hasNone && <SelectItem value="__none__">ไม่ระบุแผนก</SelectItem>}
                {deptOptions.list.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          {teams.length > 0 && (
            <Select value={teamId} onValueChange={setTeamId}>
              <SelectTrigger size="sm" className="h-9 bg-tint/[0.04] text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ทุกทีม</SelectItem>
                <SelectItem value="__none__">ไม่มีทีม</SelectItem>
                {teams.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <FilterChips<RoleFilter>
            label="Role"
            value={role}
            onChange={setRole}
            options={[
              { value: "all", label: "ทั้งหมด" },
              { value: "CEO", label: "CEO" },
              { value: "ADMIN", label: "Admin" },
              { value: "MANAGER", label: "Manager" },
              { value: "EMPLOYEE", label: "Employee" },
            ]}
          />
          <div className="h-4 w-px bg-tint/10" />
          <FilterChips<StatusFilter>
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "ทั้งหมด" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
              { value: "pending", label: "Pending" },
            ]}
          />
          <div className="ml-auto flex items-center gap-2">
            <span className="font-mono text-muted-foreground">{filtered.length} / {users.length}</span>
            <div className="inline-flex rounded-md border border-tint/10 bg-tint/[0.02] p-0.5">
              <button type="button" onClick={() => changeView("grid")} title="การ์ด" className={cn("rounded p-1 transition", view === "grid" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground")}><LayoutGrid className="size-4" /></button>
              <button type="button" onClick={() => changeView("table")} title="ตาราง" className={cn("rounded p-1 transition", view === "table" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground")}><ListIcon className="size-4" /></button>
            </div>
          </div>
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
          <Users className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">ไม่พบพนักงานที่ตรงกับเงื่อนไข</p>
        </div>
      ) : view === "table" ? (
        <EmployeeTable users={filtered} currentUserId={currentUserId} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((u) => (
            <EmployeeCard key={u.id} u={u} isSelf={u.id === currentUserId} />
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ u }: { u: Employee }) {
  if (u.status === "PENDING") return <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-300"><Clock className="mr-0.5 size-2.5" /> รออนุมัติ</Badge>;
  if (!u.active) return <Badge variant="outline" className="border-zinc-500/30 bg-zinc-500/10 text-[10px] text-muted-foreground">Inactive</Badge>;
  return <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-600 dark:text-emerald-300">Active</Badge>;
}

function EmployeeTable({ users, currentUserId }: { users: Employee[]; currentUserId: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-tint/10">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-tint/10 bg-tint/[0.03] text-left text-[11px] uppercase tracking-wider text-muted-foreground">
            <th className="px-3 py-2.5 font-semibold">พนักงาน</th>
            <th className="px-3 py-2.5 font-semibold">ตำแหน่ง / แผนก</th>
            <th className="px-3 py-2.5 font-semibold">ทีม</th>
            <th className="px-3 py-2.5 font-semibold">Role</th>
            <th className="px-3 py-2.5 font-semibold">สถานะ</th>
            <th className="px-3 py-2.5 text-right font-semibold">งานเสร็จ</th>
            <th className="px-3 py-2.5"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-tint/5">
          {users.map((u) => {
            const meta = ROLE_META[u.role];
            return (
              <tr key={u.id} className="group transition-colors hover:bg-tint/[0.02]">
                <td className="px-3 py-2">
                  <Link href={`/ceo/people/${u.id}`} className="flex items-center gap-2.5">
                    <Avatar className="size-8 shrink-0">{u.image && <AvatarImage src={u.image} />}<AvatarFallback className="bg-muted text-xs">{u.name?.[0] ?? "?"}</AvatarFallback></Avatar>
                    <span className="min-w-0">
                      <span className="block truncate text-foreground group-hover:underline">{u.name ?? "—"}{u.id === currentUserId && <span className="ml-1 text-[11px] text-muted-foreground">(คุณ)</span>}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{u.email}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-3 py-2 text-muted-foreground">
                  <div className="truncate">{u.position || "—"}</div>
                  {u.department && <div className="truncate text-[11px] text-muted-foreground">{u.department}</div>}
                </td>
                <td className="px-3 py-2 text-muted-foreground">{u.team?.name ?? <span className="text-muted-foreground">—</span>}</td>
                <td className="px-3 py-2"><Badge variant="outline" className={cn("gap-1 text-[10px]", meta.tone)}><meta.icon className="size-2.5" /> {meta.label}</Badge></td>
                <td className="px-3 py-2"><div className="flex items-center gap-1"><StatusBadge u={u} />{u.lineLinked && <MessageCircle className="size-3 text-[#06C755]" />}</div></td>
                <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">{u.tasksDone}</td>
                <td className="px-3 py-2 text-right"><UserRowActions userId={u.id} userName={u.name ?? u.email} currentRole={u.role} active={u.active} isSelf={u.id === currentUserId} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  tone,
  hint,
  interactive,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  tone: string;
  hint?: string;
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-tint/10 bg-tint/[0.02] p-4 transition",
        interactive && "hover:border-tint/20 hover:bg-tint/[0.04]",
      )}
    >
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className={cn("mt-1 text-2xl font-semibold tabular-nums", tone)}>{value}</div>
      {hint && <div className="mt-0.5 text-[10px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function RoleBreakdown({
  stats,
}: {
  stats: { byRole: Record<Role, number> };
}) {
  return (
    <div className="col-span-2 rounded-xl border border-tint/10 bg-tint/[0.02] p-4 sm:col-span-3 lg:col-span-1">
      <div className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">แบ่งตาม Role</div>
      <div className="grid grid-cols-2 gap-1.5">
        {ROLE_ORDER.map((r) => {
          const meta = ROLE_META[r];
          const Icon = meta.icon;
          return (
            <div key={r} className="flex items-center gap-1.5 text-xs">
              <Icon className={cn("size-3.5", meta.chip)} />
              <span className="text-muted-foreground">{meta.label}</span>
              <span className="ml-auto font-mono tabular-nums text-foreground">
                {stats.byRole[r]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FilterChips<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-muted-foreground">{label}:</span>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => {
          const active = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              className={cn(
                "rounded-md border px-2 py-0.5 text-[11px] transition",
                active
                  ? "border-tint/20 bg-tint/10 text-foreground"
                  : "border-transparent text-muted-foreground hover:border-tint/10 hover:bg-tint/[0.04] hover:text-foreground",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EmployeeCard({ u, isSelf }: { u: Employee; isSelf: boolean }) {
  const meta = ROLE_META[u.role];
  const isPending = u.status === "PENDING";
  const isInactive = !u.active && u.status === "APPROVED";
  const tenureDays = u.startDate
    ? Math.max(0, Math.floor((Date.now() - new Date(u.startDate).getTime()) / 86_400_000))
    : null;

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border bg-gradient-to-b from-tint/[0.03] to-transparent p-4 transition",
        isPending
          ? "border-amber-500/20 hover:border-amber-500/30"
          : isInactive
            ? "border-tint/5 opacity-75 hover:opacity-100"
            : "border-tint/10 hover:border-tint/20 hover:bg-tint/[0.04]",
      )}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <Link
          href={`/ceo/people/${u.id}`}
          className="shrink-0 transition hover:ring-2 hover:ring-tint/20"
        >
          <Avatar className="size-12">
            {u.image && <AvatarImage src={u.image} />}
            <AvatarFallback className="bg-muted">{u.name?.[0] ?? "?"}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Link
                href={`/ceo/people/${u.id}`}
                className="block truncate font-medium hover:underline"
              >
                {u.name ?? "—"}
                {isSelf && <span className="ml-1 text-xs text-muted-foreground">(คุณ)</span>}
              </Link>
              <div className="truncate text-[11px] text-muted-foreground">{u.email}</div>
            </div>
            <UserRowActions
              userId={u.id}
              userName={u.name ?? u.email}
              currentRole={u.role}
              active={u.active}
              isSelf={isSelf}
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <Badge variant="outline" className={cn("gap-1 text-[10px]", meta.tone)}>
              <meta.icon className="size-2.5" /> {meta.label}
            </Badge>
            {isPending ? (
              <Badge
                variant="outline"
                className="border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-300"
              >
                <Clock className="mr-0.5 size-2.5" /> รออนุมัติ
              </Badge>
            ) : isInactive ? (
              <Badge
                variant="outline"
                className="border-zinc-500/30 bg-zinc-500/10 text-[10px] text-muted-foreground"
              >
                Inactive
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-600 dark:text-emerald-300"
              >
                Active
              </Badge>
            )}
            {u.lineLinked && (
              <Badge
                variant="outline"
                className="border-[#06C755]/30 bg-[#06C755]/10 text-[10px] text-[#06C755]"
              >
                <MessageCircle className="mr-0.5 size-2.5" /> LINE
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Info rows */}
      <div className="mt-3 space-y-1 text-[11px] text-muted-foreground">
        {(u.position || u.department) && (
          <div className="flex items-start gap-2">
            <Briefcase className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
            <span className="min-w-0 truncate">
              {u.position || "—"}
              {u.department && (
                <span className="text-muted-foreground"> · {u.department}</span>
              )}
            </span>
          </div>
        )}
        {u.team && (
          <div className="flex items-center gap-2">
            <Building2 className="size-3 shrink-0 text-muted-foreground" />
            <span className="truncate">{u.team.name}</span>
          </div>
        )}
        {u.employeeId && (
          <div className="flex items-center gap-2">
            <Hash className="size-3 shrink-0 text-muted-foreground" />
            <span className="truncate font-mono">{u.employeeId}</span>
          </div>
        )}
        {u.phone && (
          <div className="flex items-center gap-2">
            <Phone className="size-3 shrink-0 text-muted-foreground" />
            <span className="truncate font-mono">{u.phone}</span>
          </div>
        )}
      </div>

      {/* Footer: stats */}
      <div className="mt-3 flex items-center gap-3 border-t border-tint/5 pt-2.5 text-[11px]">
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <span className="font-mono tabular-nums text-foreground">{u.tasksDone}</span>
          <span>งานเสร็จ</span>
        </span>
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <span className="font-mono tabular-nums text-foreground">{u.checkIns}</span>
          <span>check-ins</span>
        </span>
        {tenureDays !== null && (
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <CalendarDays className="size-3" />
            <span className="tabular-nums">{tenureDays}</span>
            <span>วัน</span>
          </span>
        )}
        {u.birthday && (
          <Cake className="ml-auto size-3 text-muted-foreground" />
        )}
        <Link
          href={`/ceo/people/${u.id}`}
          className="ml-auto inline-flex items-center gap-0.5 text-muted-foreground transition hover:text-foreground"
          aria-label="ดูรายละเอียด"
        >
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}
