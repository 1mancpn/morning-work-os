"use client";

import { useState, useMemo, useTransition } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApprovalActions } from "@/components/admin/approval-actions";
import { approveLeave, rejectLeave } from "@/lib/actions/leaves";
import { approveOvertime, rejectOvertime } from "@/lib/actions/overtime";
import { UserPlus, CalendarOff, Check, X, ChevronDown, Mail, Phone, Hash, Briefcase, Building2, MessageCircle, Inbox, Clock } from "lucide-react";
import { cn, formatThaiDate } from "@/lib/utils";
import { differenceInCalendarDays } from "date-fns";
import { toast } from "sonner";

export type PendingUser = { id: string; name: string | null; email: string; image: string | null; position: string | null; department: string | null; employeeId: string | null; phone: string | null; bio: string | null; lineUserId: string | null; requestedAt: string; teamName: string | null };
export type PendingLeave = { id: string; userName: string | null; userEmail: string; userImage: string | null; type: "VACATION" | "SICK" | "PERSONAL"; startDate: string; endDate: string; halfDay: boolean; reason: string; createdAt: string };
export type HandledUser = { id: string; name: string | null; email: string; image: string | null; status: "APPROVED" | "REJECTED"; handledAt: string };
export type HandledLeave = { id: string; userName: string | null; userEmail: string; userImage: string | null; type: "VACATION" | "SICK" | "PERSONAL"; startDate: string; endDate: string; halfDay: boolean; reason: string; status: "APPROVED" | "REJECTED" | "CANCELLED"; handledAt: string };
export type PendingOvertime = { id: string; userName: string | null; userEmail: string; userImage: string | null; date: string; hours: number; reason: string; createdAt: string };
export type HandledOvertime = { id: string; userName: string | null; userEmail: string; userImage: string | null; date: string; hours: number; reason: string; status: "APPROVED" | "REJECTED" | "CANCELLED"; handledAt: string };

const LEAVE_LABEL = { VACATION: "ลาพักผ่อน", SICK: "ลาป่วย", PERSONAL: "ลากิจ" } as const;
const USER_STATUS = { APPROVED: { label: "อนุมัติแล้ว", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400" }, REJECTED: { label: "ไม่อนุมัติ", cls: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300", dot: "bg-red-400" } } as const;
const LEAVE_STATUS = { ...USER_STATUS, CANCELLED: { label: "ยกเลิก", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", dot: "bg-zinc-500" } } as const;

const FILTERS = [{ key: "all", label: "ทั้งหมด" }, { key: "user", label: "พนักงานใหม่" }, { key: "leave", label: "คำขอลา" }, { key: "ot", label: "โอที" }] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

const leaveDays = (s: Date, e: Date, half: boolean) => (half ? 0.5 : Math.max(1, differenceInCalendarDays(e, s) + 1));

export function ApprovalsInbox({ users, leaves, overtimes, handledUsers, handledLeaves, handledOvertimes, teams }: { users: PendingUser[]; leaves: PendingLeave[]; overtimes: PendingOvertime[]; handledUsers: HandledUser[]; handledLeaves: HandledLeave[]; handledOvertimes: HandledOvertime[]; teams: { id: string; name: string }[] }) {
  const [filter, setFilter] = useState<FilterKey>("all");

  const items = useMemo(() => {
    const m = [
      ...users.map((u) => ({ t: "pu" as const, kind: "user" as const, pending: 1, ts: u.requestedAt, u })),
      ...leaves.map((l) => ({ t: "pl" as const, kind: "leave" as const, pending: 1, ts: l.createdAt, l })),
      ...overtimes.map((o) => ({ t: "po" as const, kind: "ot" as const, pending: 1, ts: o.createdAt, o })),
      ...handledUsers.map((hu) => ({ t: "hu" as const, kind: "user" as const, pending: 0, ts: hu.handledAt, hu })),
      ...handledLeaves.map((hl) => ({ t: "hl" as const, kind: "leave" as const, pending: 0, ts: hl.handledAt, hl })),
      ...handledOvertimes.map((ho) => ({ t: "ho" as const, kind: "ot" as const, pending: 0, ts: ho.handledAt, ho })),
    ];
    // pending first, then newest-handled
    return m.sort((a, b) => (b.pending - a.pending) || (new Date(b.ts).getTime() - new Date(a.ts).getTime()));
  }, [users, leaves, overtimes, handledUsers, handledLeaves, handledOvertimes]);

  const shown = items.filter((it) => filter === "all" || it.kind === filter);
  const pendingCount = users.length + leaves.length + overtimes.length;
  const counts = {
    all: items.length,
    user: users.length + handledUsers.length,
    leave: leaves.length + handledLeaves.length,
    ot: overtimes.length + handledOvertimes.length,
  };

  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
      <div className="flex flex-wrap items-center gap-2 border-b border-tint/10 px-3 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground"><Inbox className="size-4 text-amber-600 dark:text-amber-300" /> อนุมัติ & ประวัติ {pendingCount > 0 && <span className="rounded-full bg-amber-500/15 px-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-300">รอ {pendingCount}</span>}</span>
        <div className="ml-auto inline-flex rounded-lg border border-tint/10 bg-tint/[0.02] p-0.5">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" onClick={() => setFilter(f.key)}
              className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition", filter === f.key ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground")}>
              {f.label} <span className="tabular-nums text-muted-foreground">{counts[f.key]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-tint/5">
        {shown.length === 0 && (
          <div className="py-14 text-center text-sm text-muted-foreground">ไม่มีรายการ</div>
        )}
        {shown.map((it) => {
          switch (it.t) {
            case "pu": return <UserRow key={`pu-${it.u.id}`} u={it.u} teams={teams} />;
            case "pl": return <LeaveRow key={`pl-${it.l.id}`} l={it.l} />;
            case "po": return <OvertimeRow key={`po-${it.o.id}`} o={it.o} />;
            case "hu": return <HandledUserRow key={`hu-${it.hu.id}`} h={it.hu} />;
            case "hl": return <HandledLeaveRow key={`hl-${it.hl.id}`} h={it.hl} />;
            case "ho": return <HandledOvertimeRow key={`ho-${it.ho.id}`} h={it.ho} />;
          }
        })}
      </div>
    </div>
  );
}

function RowShell({ dot, avatar, children }: { dot: string; avatar: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-3 py-3 transition-colors hover:bg-tint/[0.02]">
      <span className={cn("mt-3.5 size-2 shrink-0 rounded-full", dot)} />
      {avatar}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

const Av = ({ src, name, className }: { src: string | null; name: string | null; className?: string }) => (
  <Avatar className={cn("shrink-0 ring-1 ring-tint/10", className)}>{src && <AvatarImage src={src} />}<AvatarFallback className="bg-muted text-xs">{name?.[0] ?? "?"}</AvatarFallback></Avatar>
);

function UserRow({ u, teams }: { u: PendingUser; teams: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <RowShell dot="bg-amber-400" avatar={<Av src={u.image} name={u.name} className="size-9" />}>
      <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
        <button type="button" onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-medium text-foreground">{u.name ?? u.email}</span>
            <Badge variant="outline" className="shrink-0 border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-200"><UserPlus className="mr-0.5 size-2.5" /> พนักงานใหม่</Badge>
            {u.lineUserId && <MessageCircle className="size-3 shrink-0 text-[#06C755]" />}
            <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition", open && "rotate-180")} />
          </div>
          <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{[u.position, u.department].filter(Boolean).join(" · ") || "ยังไม่ระบุตำแหน่ง"} · ส่ง {formatThaiDate(new Date(u.requestedAt))}</div>
        </button>
        <div className="w-[180px] shrink-0"><ApprovalActions userId={u.id} teams={teams} /></div>
      </div>
      {open && (
        <div className="mt-2 grid gap-1.5 rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
          <Info icon={Mail} label="อีเมล" value={u.email} mono />
          <Info icon={Briefcase} label="ตำแหน่ง" value={u.position} />
          <Info icon={Building2} label="แผนก" value={u.department} />
          <Info icon={Hash} label="รหัสพนักงาน" value={u.employeeId} mono />
          <Info icon={Phone} label="เบอร์โทร" value={u.phone} mono />
          {u.bio && <div className="mt-1 border-t border-tint/5 pt-2 text-xs text-muted-foreground"><span className="text-[10px] uppercase tracking-wider text-muted-foreground">แนะนำตัว</span><div className="mt-0.5">{u.bio}</div></div>}
        </div>
      )}
    </RowShell>
  );
}

function LeaveRow({ l }: { l: PendingLeave }) {
  const [pending, start] = useTransition();
  const s = new Date(l.startDate), e = new Date(l.endDate);
  const same = s.getTime() === e.getTime();
  const days = leaveDays(s, e, l.halfDay);
  const approve = () => start(async () => { try { await approveLeave(l.id); toast.success("อนุมัติและแจ้งเตือนแล้ว"); } catch (er) { toast.error(er instanceof Error ? er.message : "ล้มเหลว"); } });
  const reject = () => { const reason = prompt("เหตุผลที่ไม่อนุมัติ:"); if (!reason) return; start(async () => { try { await rejectLeave(l.id, reason); toast.success("ปฏิเสธและแจ้งเตือนแล้ว"); } catch (er) { toast.error(er instanceof Error ? er.message : "ล้มเหลว"); } }); };
  return (
    <RowShell dot="bg-amber-400" avatar={<Av src={l.userImage} name={l.userName} className="size-9" />}>
      <div className="flex flex-wrap items-start gap-x-2 gap-y-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-foreground">{l.userName ?? l.userEmail}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-sky-700 dark:text-sky-200"><CalendarOff className="size-3" /> {LEAVE_LABEL[l.type]}{l.halfDay && " (ครึ่งวัน)"}</span>
            <span className="font-medium text-foreground">{days} วัน</span>
            <span className="text-muted-foreground">{same ? formatThaiDate(s) : `${formatThaiDate(s)} – ${formatThaiDate(e)}`}</span>
          </div>
          {l.reason && <div className="mt-1 text-xs text-muted-foreground">เหตุผล: {l.reason}</div>}
        </div>
        <div className="flex shrink-0 gap-1.5">
          <Button type="button" size="sm" onClick={approve} disabled={pending} className="h-8 gap-1 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/30"><Check className="size-3.5" /> อนุมัติ</Button>
          <Button type="button" size="sm" variant="outline" onClick={reject} disabled={pending} className="h-8 gap-1 text-red-600 dark:text-red-300 hover:text-red-700 dark:text-red-200"><X className="size-3.5" /> ปฏิเสธ</Button>
        </div>
      </div>
    </RowShell>
  );
}

function HandledUserRow({ h }: { h: HandledUser }) {
  const st = USER_STATUS[h.status];
  return (
    <RowShell dot={st.dot} avatar={<Av src={h.image} name={h.name} className="size-9 opacity-80" />}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm text-muted-foreground">{h.name ?? h.email}</span>
            <Badge variant="outline" className="shrink-0 border-violet-500/20 bg-violet-500/5 text-[10px] text-violet-600 dark:text-violet-300/80"><UserPlus className="mr-0.5 size-2.5" /> พนักงานใหม่</Badge>
          </div>
          <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{formatThaiDate(new Date(h.handledAt))}</div>
        </div>
        <Badge variant="outline" className={cn("shrink-0", st.cls)}>{st.label}</Badge>
      </div>
    </RowShell>
  );
}

function HandledLeaveRow({ h }: { h: HandledLeave }) {
  const st = LEAVE_STATUS[h.status];
  const s = new Date(h.startDate), e = new Date(h.endDate);
  const same = s.getTime() === e.getTime();
  const days = leaveDays(s, e, h.halfDay);
  return (
    <RowShell dot={st.dot} avatar={<Av src={h.userImage} name={h.userName} className="size-9 opacity-80" />}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-muted-foreground">{h.userName ?? h.userEmail}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/20 bg-sky-500/5 px-1.5 py-0.5 text-sky-600 dark:text-sky-300/80"><CalendarOff className="size-3" /> {LEAVE_LABEL[h.type]}{h.halfDay && " (ครึ่งวัน)"}</span>
            <span className="font-medium text-muted-foreground">{days} วัน</span>
            <span className="text-muted-foreground">{same ? formatThaiDate(s) : `${formatThaiDate(s)} – ${formatThaiDate(e)}`}</span>
          </div>
          {h.reason && <div className="mt-1 truncate text-xs text-muted-foreground">เหตุผล: {h.reason}</div>}
        </div>
        <Badge variant="outline" className={cn("mt-0.5 shrink-0", st.cls)}>{st.label}</Badge>
      </div>
    </RowShell>
  );
}

function OvertimeRow({ o }: { o: PendingOvertime }) {
  const [pending, start] = useTransition();
  const approve = () => start(async () => { try { await approveOvertime(o.id); toast.success("อนุมัติแล้ว"); } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); } });
  const reject = () => { const reason = prompt("เหตุผลที่ไม่อนุมัติ:"); if (!reason) return; start(async () => { try { await rejectOvertime(o.id, reason); toast.success("ปฏิเสธแล้ว"); } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); } }); };
  return (
    <RowShell dot="bg-amber-400" avatar={<Av src={o.userImage} name={o.userName} className="size-9" />}>
      <div className="flex flex-wrap items-start gap-x-2 gap-y-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-foreground">{o.userName ?? o.userEmail}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 rounded-md border border-orange-500/30 bg-orange-500/10 px-1.5 py-0.5 text-orange-700 dark:text-orange-200"><Clock className="size-3" /> โอที {o.hours} ชม.</span>
            <span className="text-muted-foreground">{formatThaiDate(new Date(o.date))}</span>
          </div>
          {o.reason && <div className="mt-1 text-xs text-muted-foreground">{o.reason}</div>}
        </div>
        <div className="flex shrink-0 gap-1.5">
          <Button type="button" size="sm" onClick={approve} disabled={pending} className="h-8 gap-1 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/30"><Check className="size-3.5" /> อนุมัติ</Button>
          <Button type="button" size="sm" variant="outline" onClick={reject} disabled={pending} className="h-8 gap-1 text-red-600 dark:text-red-300 hover:text-red-700 dark:text-red-200"><X className="size-3.5" /> ปฏิเสธ</Button>
        </div>
      </div>
    </RowShell>
  );
}

function HandledOvertimeRow({ h }: { h: HandledOvertime }) {
  const st = LEAVE_STATUS[h.status];
  return (
    <RowShell dot={st.dot} avatar={<Av src={h.userImage} name={h.userName} className="size-9 opacity-80" />}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-muted-foreground">{h.userName ?? h.userEmail}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 rounded-md border border-orange-500/20 bg-orange-500/5 px-1.5 py-0.5 text-orange-600 dark:text-orange-300/80"><Clock className="size-3" /> โอที {h.hours} ชม.</span>
            <span className="text-muted-foreground">{formatThaiDate(new Date(h.date))}</span>
          </div>
          {h.reason && <div className="mt-1 truncate text-xs text-muted-foreground">{h.reason}</div>}
        </div>
        <Badge variant="outline" className={cn("mt-0.5 shrink-0", st.cls)}>{st.label}</Badge>
      </div>
    </RowShell>
  );
}

function Info({ icon: Icon, label, value, mono }: { icon: React.ElementType; label: string; value: string | null; mono?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="w-20 shrink-0 text-xs text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 flex-1 truncate text-xs", mono && "font-mono", value ? "text-foreground" : "italic text-muted-foreground")}>{value || "—"}</span>
    </div>
  );
}
