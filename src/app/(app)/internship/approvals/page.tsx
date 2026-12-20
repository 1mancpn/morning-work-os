import { requireActiveUser, ADMIN_ROLES } from "@/lib/auth-guard";
import { internPrisma } from "@/lib/intern-prisma";
import { PageHeader } from "@/components/layout/page-header";
import { TabNav } from "@/components/layout/tab-nav";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatThaiDate, cn } from "@/lib/utils";
import {
  UserCheck2,
  Clock,
  Mail,
  Phone,
  Cake,
  Building2,
  GraduationCap,
  CalendarDays,
  Target,
  CheckCircle2,
  XCircle,
  Sparkles,
} from "lucide-react";
import { ApprovalButtons } from "@/components/internship/approval-buttons";
import { differenceInDays, differenceInYears } from "date-fns";
import { INTERN_LINE_EMAIL_DOMAIN } from "@/lib/site-config";

export const dynamic = "force-dynamic";

function isLineEmail(email: string | null | undefined) {
  return !email || email.toLowerCase().endsWith(`@${INTERN_LINE_EMAIL_DOMAIN}`);
}

type FilterKey = "pending" | "awaiting" | "handled";

export default async function InternshipApprovalsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  await requireActiveUser(ADMIN_ROLES);
  const sp = await searchParams;
  const filter: FilterKey = ["pending", "awaiting", "handled"].includes(sp.filter ?? "")
    ? (sp.filter as FilterKey)
    : "pending";

  const [pendingCount, awaitingCount, handledCount] = await Promise.all([
    internPrisma.user.count({
      where: { status: "PENDING", role: "INTERN", approvalRequestedAt: { not: null } },
    }),
    internPrisma.user.count({
      where: { status: "PENDING", role: "INTERN", approvalRequestedAt: null },
    }),
    internPrisma.user.count({
      where: {
        status: { in: ["APPROVED", "REJECTED"] },
        role: "INTERN",
        approvedAt: { not: null },
      },
    }),
  ]);

  const [pending, awaitingOnboarding, recentlyHandled] = await Promise.all([
    filter === "pending"
      ? internPrisma.user.findMany({
          where: {
            status: "PENDING",
            role: "INTERN",
            approvalRequestedAt: { not: null },
          },
          include: { internship: { include: { university: true } } },
          orderBy: { approvalRequestedAt: "asc" },
          take: 50,
        })
      : Promise.resolve([]),
    filter === "awaiting"
      ? internPrisma.user.findMany({
          where: {
            status: "PENDING",
            role: "INTERN",
            approvalRequestedAt: null,
          },
          include: { internship: { include: { university: true } } },
          orderBy: { createdAt: "desc" },
          take: 50,
        })
      : Promise.resolve([]),
    filter === "handled"
      ? internPrisma.user.findMany({
          where: {
            status: { in: ["APPROVED", "REJECTED"] },
            role: "INTERN",
            approvedAt: { not: null },
          },
          orderBy: { approvedAt: "desc" },
          take: 30,
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="checkMark"
        title="คำขออนุมัติ นศ. ฝึกงาน"
        description={
          pendingCount > 0
            ? `${pendingCount} คำขอรอคุณอนุมัติ`
            : handledCount > 0
              ? `ไม่มีคำขอรออนุมัติ · รีวิวล่าสุด ${handledCount} คน`
              : "ไม่มีคำขอรออนุมัติ"
        }
      />

      <TabNav
        basePath="/internship/approvals"
        paramName="filter"
        current={filter}
        tabs={[
          { key: "pending", label: "พร้อมอนุมัติ", count: pendingCount, badge: "amber" },
          { key: "awaiting", label: "รอกรอกข้อมูล", count: awaitingCount },
          { key: "handled", label: "ล่าสุด", count: handledCount, badge: "emerald" },
        ]}
      />

      {/* Pending section */}
      {filter === "pending" &&
        (pending.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.03] py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/15">
            <Sparkles className="size-7 text-emerald-600 dark:text-emerald-300" />
          </div>
          <h3 className="mt-4 text-lg font-semibold text-emerald-700 dark:text-emerald-100">
            เคลียร์แล้ว ไม่มีคำขอรออนุมัติ 🎉
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            พักหายใจสักครู่ — จะมี notification เมื่อมี นศ. ใหม่ยื่นคำขอ
          </p>
        </div>
      ) : (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            <UserCheck2 className="size-4 text-amber-600 dark:text-amber-300" />
            คำขอรออนุมัติ ({pending.length})
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {pending.map((u) => {
              const waitingDays = differenceInDays(new Date(), u.createdAt);
              const age = u.birthday ? differenceInYears(new Date(), u.birthday) : null;
              const hasInternship = !!u.internship;
              const urgent = waitingDays >= 3;
              return (
                <Card
                  key={u.id}
                  className={cn(
                    "overflow-hidden border bg-gradient-to-b from-tint/[0.03] to-transparent transition-colors",
                    urgent ? "border-amber-500/30 hover:border-amber-500/50" : "border-tint/10 hover:border-tint/20",
                  )}
                >
                  {urgent && (
                    <div className="flex items-center gap-1.5 border-b border-amber-500/30 bg-amber-500/[0.08] px-4 py-1.5 text-[11px] text-amber-700 dark:text-amber-200">
                      <Clock className="size-3" />
                      รอมา {waitingDays} วันแล้ว
                    </div>
                  )}

                  <CardContent className="space-y-4 p-5">
                    {/* Header */}
                    <div className="flex items-start gap-3">
                      <Avatar className="size-14 shrink-0">
                        {u.image && <AvatarImage src={u.image} />}
                        <AvatarFallback className="bg-muted text-lg">{u.name?.[0] ?? "?"}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="truncate text-base font-semibold">{u.name ?? "ไม่ระบุชื่อ"}</span>
                          {u.nickname && <span className="text-xs text-muted-foreground">({u.nickname})</span>}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                          <span>ยื่นเมื่อ {formatThaiDate(u.createdAt)}</span>
                          {waitingDays === 0 ? (
                            <span className="text-emerald-600 dark:text-emerald-400">· วันนี้</span>
                          ) : (
                            <span>· {waitingDays} วันก่อน</span>
                          )}
                        </div>
                        {hasInternship && (
                          <Badge variant="outline" className="mt-1.5 border-sky-500/30 bg-sky-500/10 text-[10px] text-sky-600 dark:text-sky-300">
                            <GraduationCap className="mr-0.5 size-2.5" /> กรอกข้อมูลฝึกงานแล้ว
                          </Badge>
                        )}
                        {!hasInternship && (
                          <Badge variant="outline" className="mt-1.5 border-red-500/30 bg-red-500/10 text-[10px] text-red-600 dark:text-red-300">
                            ยังไม่ครบ · ขาดข้อมูลฝึกงาน
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Contact info */}
                    <div className="grid gap-2 rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-xs">
                      {!isLineEmail(u.email) && (
                        <IconRow icon={Mail} label="Email" value={u.email} mono />
                      )}
                      {u.phone && <IconRow icon={Phone} label="เบอร์โทร" value={u.phone} mono />}
                      {u.birthday && (
                        <IconRow
                          icon={Cake}
                          label="วันเกิด"
                          value={`${formatThaiDate(u.birthday)}${age != null ? ` · อายุ ${age} ปี` : ""}`}
                        />
                      )}
                    </div>

                    {/* Internship info */}
                    {hasInternship && u.internship && (
                      <div className="grid gap-2 rounded-lg border border-sky-500/20 bg-sky-500/[0.04] p-3 text-xs">
                        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-sky-600 dark:text-sky-300/70">
                          <GraduationCap className="size-3" /> ข้อมูลฝึกงาน
                        </div>
                        {u.internship.university?.name && (
                          <IconRow icon={Building2} label="มหาวิทยาลัย" value={u.internship.university.name} />
                        )}
                        {(u.internship.faculty || u.internship.program) && (
                          <IconRow
                            icon={GraduationCap}
                            label="สาขา"
                            value={[u.internship.faculty, u.internship.program].filter(Boolean).join(" · ")}
                          />
                        )}
                        {u.internship.studentCode && (
                          <IconRow icon={GraduationCap} label="รหัส นศ." value={u.internship.studentCode} mono />
                        )}
                        {u.internship.studyYear && (
                          <IconRow icon={GraduationCap} label="ชั้นปี" value={`ปี ${u.internship.studyYear}${u.internship.gpa != null ? ` · GPA ${u.internship.gpa.toFixed(2)}` : ""}`} />
                        )}
                        {u.internship.startDate && u.internship.endDate && (
                          <IconRow
                            icon={CalendarDays}
                            label="ช่วงฝึก"
                            value={`${formatThaiDate(u.internship.startDate)} - ${formatThaiDate(u.internship.endDate)}`}
                          />
                        )}
                        {u.internship.requiredHours && (
                          <IconRow icon={Clock} label="ชั่วโมง" value={`${u.internship.requiredHours} ชม.`} />
                        )}
                        {u.internship.interest && (
                          <IconRow icon={Target} label="ความสนใจ" value={u.internship.interest} />
                        )}
                      </div>
                    )}

                    {/* Bio */}
                    {u.bio && (
                      <div className="rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-xs">
                        <div className="mb-1 flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                          💬 แนะนำตัว
                        </div>
                        <p className="whitespace-pre-line text-foreground">{u.bio}</p>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="border-t border-tint/5 pt-3">
                      <ApprovalButtons userId={u.id} />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      ))}

      {/* Awaiting onboarding — signed up but not requested approval yet */}
      {filter === "awaiting" &&
        (awaitingOnboarding.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-tint/10 bg-tint/[0.02] py-16 text-center">
            <Clock className="size-8 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">ไม่มีคนที่รอกรอกข้อมูล</p>
          </div>
        ) : (
        <section>
          <p className="mb-3 text-xs text-muted-foreground">
            สมัครแล้วแต่ยังไม่ส่งคำขออนุมัติ — admin ดูได้แต่ยังไม่ต้องอนุมัติ
          </p>
          <div className="overflow-hidden rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="divide-y divide-tint/5">
              {awaitingOnboarding.map((u) => {
                const waitingDays = differenceInDays(new Date(), u.createdAt);
                return (
                  <div key={u.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <Avatar className="size-8 shrink-0">
                      {u.image && <AvatarImage src={u.image} />}
                      <AvatarFallback className="bg-muted text-xs">{u.name?.[0] ?? "?"}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{u.name ?? "ไม่ระบุชื่อ"}</div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {isLineEmail(u.email) ? "ผ่าน LINE" : u.email}
                      </div>
                    </div>
                    {u.internship ? (
                      <Badge variant="outline" className="border-sky-500/20 bg-sky-500/10 text-[10px] text-sky-600 dark:text-sky-300">
                        กรอกบางส่วน
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-zinc-500/30 bg-zinc-500/10 text-[10px] text-muted-foreground">
                        ยังไม่เริ่ม
                      </Badge>
                    )}
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                      สมัคร {waitingDays === 0 ? "วันนี้" : `${waitingDays} วันก่อน`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ))}

      {/* Recently handled */}
      {filter === "handled" &&
        (recentlyHandled.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-tint/10 bg-tint/[0.02] py-16 text-center">
            <Clock className="size-8 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">ยังไม่มีการอนุมัติ/ปฏิเสธล่าสุด</p>
          </div>
        ) : (
        <section>
          <div className="overflow-hidden rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="divide-y divide-tint/5">
              {recentlyHandled.map((u) => {
                const isApproved = u.status === "APPROVED";
                return (
                  <div key={u.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <Avatar className="size-8 shrink-0">
                      {u.image && <AvatarImage src={u.image} />}
                      <AvatarFallback className="bg-muted text-xs">{u.name?.[0] ?? "?"}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{u.name ?? "ไม่ระบุชื่อ"}</div>
                      {u.nickname && <div className="text-xs text-muted-foreground">({u.nickname})</div>}
                    </div>
                    {isApproved ? (
                      <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-600 dark:text-emerald-300">
                        <CheckCircle2 className="mr-0.5 size-2.5" /> อนุมัติ
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-red-500/30 bg-red-500/10 text-[10px] text-red-600 dark:text-red-300">
                        <XCircle className="mr-0.5 size-2.5" /> ปฏิเสธ
                      </Badge>
                    )}
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                      {u.approvedAt ? formatThaiDate(u.approvedAt) : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

function IconRow({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 flex-1 text-foreground", mono && "font-mono")}>{value}</span>
    </div>
  );
}

