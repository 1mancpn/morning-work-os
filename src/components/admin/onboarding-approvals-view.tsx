import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ApprovalActions } from "@/components/admin/approval-actions";
import {
  Clock,
  UserCheck2,
  Mail,
  Phone,
  Building2,
  Briefcase,
  Hash,
  Cake,
  CalendarDays,
  MessageCircle,
  HourglassIcon,
} from "lucide-react";
import { formatThaiDate } from "@/lib/utils";

export async function OnboardingApprovalsView() {
  const [pending, awaitingOnboarding, recentlyHandled, teams] = await Promise.all([
    prisma.user.findMany({
      where: { status: "PENDING", approvalRequestedAt: { not: null } },
      orderBy: { approvalRequestedAt: "asc" },
      include: { team: true },
    }),
    prisma.user.findMany({
      where: { status: "PENDING", approvalRequestedAt: null },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.user.findMany({
      where: { status: { in: ["APPROVED", "REJECTED"] }, approvedAt: { not: null } },
      orderBy: { approvedAt: "desc" },
      take: 8,
    }),
    prisma.team.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-8">
      {/* READY TO APPROVE — completed onboarding */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <span className="flex size-6 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300">
            <UserCheck2 className="size-3.5" />
          </span>
          พร้อมให้อนุมัติ ({pending.length})
          <span className="text-xs font-normal text-muted-foreground">— กรอก onboarding ครบและส่งคำขอแล้ว</span>
        </h2>
        {pending.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center">
            <UserCheck2 className="size-8 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">ไม่มีคำขอที่พร้อมอนุมัติ</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {pending.map((u) => (
              <Card key={u.id} className="border-amber-500/20 bg-gradient-to-b from-amber-500/[0.04] to-transparent">
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <Avatar className="size-12 shrink-0 ring-1 ring-tint/10">
                      {u.image && <AvatarImage src={u.image} />}
                      <AvatarFallback className="bg-muted">{u.name?.[0] ?? "?"}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{u.name ?? u.email}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <Badge
                          variant="outline"
                          className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200"
                        >
                          <Clock className="mr-1 size-3" /> ส่งเมื่อ {formatThaiDate(u.approvalRequestedAt!)}
                        </Badge>
                        {u.lineUserId && (
                          <Badge
                            variant="outline"
                            className="border-[#06C755]/30 bg-[#06C755]/10 text-[11px] text-[#06C755]"
                          >
                            <MessageCircle className="mr-1 size-3" /> LINE
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-1.5 rounded-lg border border-tint/10 bg-tint/[0.02] p-3 text-sm">
                    <InfoRow icon={Mail} label="Email" value={u.email} mono />
                    <InfoRow icon={Briefcase} label="ตำแหน่ง" value={u.position} />
                    <InfoRow icon={Building2} label="แผนก" value={u.department} />
                    <InfoRow icon={Hash} label="รหัสพนักงาน" value={u.employeeId} mono />
                    <InfoRow icon={Phone} label="เบอร์โทร" value={u.phone} mono />
                    {u.birthday && (
                      <InfoRow icon={Cake} label="วันเกิด" value={formatThaiDate(u.birthday)} />
                    )}
                    {u.startDate && (
                      <InfoRow icon={CalendarDays} label="เริ่มงาน" value={formatThaiDate(u.startDate)} />
                    )}
                  </div>

                  {u.bio && (
                    <div className="mt-3 rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-xs text-muted-foreground">
                      <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                        แนะนำตัว
                      </div>
                      {u.bio}
                    </div>
                  )}

                  <div className="mt-4">
                    <ApprovalActions
                      userId={u.id}
                      teams={teams.map((t) => ({ id: t.id, name: t.name }))}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* AWAITING ONBOARDING — signed up but not requested yet */}
      {awaitingOnboarding.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-6 items-center justify-center rounded-md border border-zinc-500/30 bg-zinc-500/10 text-muted-foreground">
              <HourglassIcon className="size-3.5" />
            </span>
            รอกรอกข้อมูล ({awaitingOnboarding.length})
            <span className="text-xs font-normal text-muted-foreground">— สมัครแล้วแต่ยังไม่ส่งคำขออนุมัติ</span>
          </h2>
          <div className="space-y-1.5">
            {awaitingOnboarding.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-sm"
              >
                <Avatar className="size-8 shrink-0">
                  {u.image && <AvatarImage src={u.image} />}
                  <AvatarFallback className="bg-muted text-xs">
                    {u.name?.[0] ?? "?"}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="truncate">{u.name ?? u.email}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{u.email}</div>
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  สมัคร {formatThaiDate(u.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {recentlyHandled.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">กิจกรรมล่าสุด</h2>
          <div className="space-y-1.5">
            {recentlyHandled.map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-lg border border-tint/5 bg-tint/[0.02] px-4 py-2.5 text-sm">
                <div className="flex items-center gap-3">
                  <Avatar className="size-7">
                    {u.image && <AvatarImage src={u.image} />}
                    <AvatarFallback className="bg-muted text-xs">{u.name?.[0] ?? "?"}</AvatarFallback>
                  </Avatar>
                  <span className="truncate">{u.name ?? u.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  {u.status === "APPROVED" ? (
                    <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">Approved</Badge>
                  ) : (
                    <Badge variant="outline" className="border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300">Rejected</Badge>
                  )}
                  <span className="text-xs text-muted-foreground">{u.approvedAt ? formatThaiDate(u.approvedAt) : "—"}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon?: React.ElementType;
  label: string;
  value: string | null | undefined;
  mono?: boolean;
}) {
  const has = !!value;
  return (
    <div className="flex items-center gap-2.5">
      {Icon && <Icon className="size-3.5 shrink-0 text-muted-foreground" />}
      <span className="w-20 shrink-0 text-xs text-muted-foreground">{label}</span>
      <span
        className={`min-w-0 flex-1 truncate text-xs ${mono ? "font-mono" : ""} ${
          has ? "text-foreground" : "italic text-muted-foreground"
        }`}
      >
        {value || "—"}
      </span>
    </div>
  );
}
