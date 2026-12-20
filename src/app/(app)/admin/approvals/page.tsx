import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { internPrisma } from "@/lib/intern-prisma";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ApprovalsInbox } from "@/components/admin/approvals-inbox";
import { HourglassIcon, UserCheck2, Plane, BookOpenCheck, ArrowRight, GraduationCap } from "lucide-react";
import { formatThaiDate } from "@/lib/utils";

export default async function ApprovalsPage() {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const [pendingUsers, pendingLeaves, teams, awaiting, recentUsers, recentLeaves, pendingOvertimes, recentOvertimes, internApprovals, internLeaves, internLogbook] = await Promise.all([
    prisma.user.findMany({ where: { status: "PENDING", approvalRequestedAt: { not: null } }, orderBy: { approvalRequestedAt: "asc" }, include: { team: true } }),
    prisma.leaveRequest.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true, email: true, image: true } } } }),
    prisma.team.findMany({ orderBy: { name: "asc" } }),
    prisma.user.findMany({ where: { status: "PENDING", approvalRequestedAt: null }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.user.findMany({ where: { status: { in: ["APPROVED", "REJECTED"] }, approvedAt: { not: null } }, orderBy: { approvedAt: "desc" }, take: 15 }),
    prisma.leaveRequest.findMany({ where: { status: { not: "PENDING" } }, orderBy: { updatedAt: "desc" }, take: 20, include: { user: { select: { name: true, email: true, image: true } } } }),
    prisma.overtimeRequest.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true, email: true, image: true } } } }),
    prisma.overtimeRequest.findMany({ where: { status: { not: "PENDING" } }, orderBy: { updatedAt: "desc" }, take: 20, include: { user: { select: { name: true, email: true, image: true } } } }),
    // ฝึกงานอยู่คนละฐานข้อมูล (intern DB) — สรุปจำนวนรออนุมัติมาโชว์เป็นทางลัดที่ฮับเดียว
    internPrisma.user.count({ where: { role: "INTERN", status: "PENDING", approvalRequestedAt: { not: null } } }).catch(() => 0),
    internPrisma.leaveRequest.count({ where: { status: "PENDING", user: { role: "INTERN" } } }).catch(() => 0),
    internPrisma.logbookEntry.count({ where: { status: "SUBMITTED" } }).catch(() => 0),
  ]);

  const internItems = [
    { href: "/internship/approvals", label: "พนักงานฝึกงานใหม่", icon: UserCheck2, count: internApprovals, tone: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300" },
    { href: "/internship/leaves", label: "คำขอลา (ฝึกงาน)", icon: Plane, count: internLeaves, tone: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300" },
    { href: "/internship/logbook", label: "Logbook รอรีวิว", icon: BookOpenCheck, count: internLogbook, tone: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300" },
  ];
  const internTotal = internApprovals + internLeaves + internLogbook;

  const users = pendingUsers.map((u) => ({
    id: u.id, name: u.name, email: u.email, image: u.image, position: u.position, department: u.department,
    employeeId: u.employeeId, phone: u.phone, bio: u.bio, lineUserId: u.lineUserId,
    requestedAt: u.approvalRequestedAt!.toISOString(), teamName: u.team?.name ?? null,
  }));
  const leaves = pendingLeaves.map((l) => ({
    id: l.id, userName: l.user?.name ?? null, userEmail: l.user?.email ?? "", userImage: l.user?.image ?? null,
    type: l.type, startDate: l.startDate.toISOString(), endDate: l.endDate.toISOString(), halfDay: l.halfDay, reason: l.reason, createdAt: l.createdAt.toISOString(),
  }));
  const handledUsers = recentUsers.map((u) => ({
    id: u.id, name: u.name, email: u.email, image: u.image, status: u.status as "APPROVED" | "REJECTED", handledAt: (u.approvedAt ?? u.updatedAt).toISOString(),
  }));
  const handledLeaves = recentLeaves.map((l) => ({
    id: l.id, userName: l.user?.name ?? null, userEmail: l.user?.email ?? "", userImage: l.user?.image ?? null,
    type: l.type, startDate: l.startDate.toISOString(), endDate: l.endDate.toISOString(), halfDay: l.halfDay, reason: l.reason,
    status: l.status as "APPROVED" | "REJECTED" | "CANCELLED", handledAt: l.updatedAt.toISOString(),
  }));

  const overtimes = pendingOvertimes.map((o) => ({
    id: o.id, userName: o.user?.name ?? null, userEmail: o.user?.email ?? "", userImage: o.user?.image ?? null,
    date: o.date.toISOString(), hours: o.hours, reason: o.reason, createdAt: o.createdAt.toISOString(),
  }));
  const handledOvertimes = recentOvertimes.map((o) => ({
    id: o.id, userName: o.user?.name ?? null, userEmail: o.user?.email ?? "", userImage: o.user?.image ?? null,
    date: o.date.toISOString(), hours: o.hours, reason: o.reason,
    status: o.status as "APPROVED" | "REJECTED" | "CANCELLED", handledAt: o.updatedAt.toISOString(),
  }));

  const total = users.length + leaves.length + overtimes.length;

  return (
    <div className="space-y-6">
      <PageHeader title="อนุมัติ" description={total > 0 ? `${total} รายการรออนุมัติ` : "ไม่มีรายการรออนุมัติ"} />

      <ApprovalsInbox users={users} leaves={leaves} overtimes={overtimes} handledUsers={handledUsers} handledLeaves={handledLeaves} handledOvertimes={handledOvertimes} teams={teams.map((t) => ({ id: t.id, name: t.name }))} />

      {/* ฝึกงาน — ทางลัดไปอนุมัติ (อยู่คนละ DB จึงลิงก์ไปหน้าเฉพาะ ไม่รวม action ในนี้) */}
      <section>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <span className="flex size-6 items-center justify-center rounded-md border border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300"><GraduationCap className="size-3.5" /></span>
          ฝึกงาน {internTotal > 0 ? `(${internTotal} รออนุมัติ)` : "— ไม่มีรายการค้าง"}
        </h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {internItems.map((it) => (
            <Link key={it.href} href={it.href} className="group flex items-center gap-3 rounded-lg border border-tint/10 bg-tint/[0.02] p-3 transition hover:border-tint/25 hover:bg-tint/5">
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg border ${it.tone}`}><it.icon className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-foreground">{it.label}</div>
                <div className="text-[11px] text-muted-foreground">{it.count > 0 ? `${it.count} รายการ` : "ไม่มีรายการ"}</div>
              </div>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </section>

      {awaiting.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <span className="flex size-6 items-center justify-center rounded-md border border-zinc-500/30 bg-zinc-500/10 text-muted-foreground"><HourglassIcon className="size-3.5" /></span>
            รอกรอกข้อมูล ({awaiting.length}) <span className="text-xs font-normal text-muted-foreground">— สมัครแล้วแต่ยังไม่ส่งคำขอ</span>
          </h2>
          <div className="space-y-1.5">
            {awaiting.map((u) => (
              <div key={u.id} className="flex items-center gap-3 rounded-lg border border-tint/5 bg-tint/[0.02] p-2.5 text-sm">
                <Avatar className="size-8 shrink-0">{u.image && <AvatarImage src={u.image} />}<AvatarFallback className="bg-muted text-xs">{u.name?.[0] ?? "?"}</AvatarFallback></Avatar>
                <div className="min-w-0 flex-1"><div className="truncate">{u.name ?? u.email}</div><div className="truncate text-[11px] text-muted-foreground">{u.email}</div></div>
                <span className="shrink-0 text-[11px] text-muted-foreground">สมัคร {formatThaiDate(u.createdAt)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
