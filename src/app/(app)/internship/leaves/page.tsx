import { requireActiveUser, ADMIN_ROLES } from "@/lib/auth-guard";
import { internPrisma } from "@/lib/intern-prisma";
import { PageHeader } from "@/components/layout/page-header";
import { TabNav } from "@/components/layout/tab-nav";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatThaiDate, cn } from "@/lib/utils";
import { Plane } from "lucide-react";
import { LeaveApprovalButtons } from "@/components/internship/leave-approval-buttons";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  SICK: "🤒 ป่วย",
  PERSONAL: "📝 กิจ",
  EMERGENCY: "🚨 ฉุกเฉิน",
  OTHER: "📅 อื่นๆ",
};

const STATUS_TONE: Record<string, string> = {
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300",
  CANCELLED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: "รออนุมัติ",
  APPROVED: "อนุมัติ",
  REJECTED: "ปฏิเสธ",
  CANCELLED: "ยกเลิก",
};

type FilterKey = "pending" | "approved" | "rejected" | "all";

const FILTER_TO_STATUS: Record<Exclude<FilterKey, "all">, string> = {
  pending: "PENDING",
  approved: "APPROVED",
  rejected: "REJECTED",
};

export default async function InternshipLeavesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  await requireActiveUser(ADMIN_ROLES);
  const sp = await searchParams;
  const filter: FilterKey = ["pending", "approved", "rejected", "all"].includes(sp.filter ?? "")
    ? (sp.filter as FilterKey)
    : "pending";

  const baseWhere = { user: { role: "INTERN" as const } };
  const where =
    filter === "all"
      ? baseWhere
      : { ...baseWhere, status: FILTER_TO_STATUS[filter] as "PENDING" | "APPROVED" | "REJECTED" };

  const [leaves, counts] = await Promise.all([
    internPrisma.leaveRequest.findMany({
      where,
      include: { user: { select: { name: true, nickname: true, email: true, image: true } } },
      orderBy: [{ status: "asc" }, { startDate: "desc" }],
      take: 100,
    }),
    internPrisma.leaveRequest.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: true,
    }),
  ]);

  const byStatus = new Map(counts.map((c) => [c.status, c._count as unknown as number]));
  const pending = byStatus.get("PENDING") ?? 0;
  const approved = byStatus.get("APPROVED") ?? 0;
  const rejected = byStatus.get("REJECTED") ?? 0;
  const total = pending + approved + rejected + (byStatus.get("CANCELLED") ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="coffee"
        title="คำขอลา"
        description={`${pending} รออนุมัติ · ${total} ทั้งหมด`}
      />

      <TabNav
        basePath="/internship/leaves"
        paramName="filter"
        current={filter}
        tabs={[
          { key: "pending", label: "รออนุมัติ", count: pending, badge: "amber" },
          { key: "approved", label: "อนุมัติ", count: approved, badge: "emerald" },
          { key: "rejected", label: "ปฏิเสธ", count: rejected, badge: "red" },
          { key: "all", label: "ทั้งหมด", count: total },
        ]}
      />

      {leaves.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center">
          <Plane className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            {filter === "pending"
              ? "ไม่มีคำขอรออนุมัติ 🎉"
              : filter === "all"
                ? "ไม่มีคำขอลา"
                : "ไม่พบคำขอในหมวดนี้"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {leaves.map((l) => (
            <Card key={l.id} className="border-tint/10 bg-tint/[0.02]">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Avatar className="size-9 shrink-0">
                    {l.user.image && <AvatarImage src={l.user.image} />}
                    <AvatarFallback className="bg-muted text-xs">
                      {l.user.name?.[0] ?? "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {l.user.name ?? l.user.email}
                      </span>
                      <Badge variant="outline" className={cn("text-[10px]", STATUS_TONE[l.status])}>
                        {STATUS_LABEL[l.status]}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">{TYPE_LABEL[l.type]}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {formatThaiDate(l.startDate)}
                        {l.startDate.toDateString() !== l.endDate.toDateString() &&
                          ` - ${formatThaiDate(l.endDate)}`}
                        <span className="ml-1 font-mono">({l.days} วัน)</span>
                      </span>
                    </div>
                    {l.reason && <p className="mt-1 text-xs text-muted-foreground">{l.reason}</p>}
                    {l.reviewNote && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        <span className="text-muted-foreground">note:</span> {l.reviewNote}
                      </p>
                    )}
                    {l.status === "PENDING" && (
                      <div className="mt-2">
                        <LeaveApprovalButtons id={l.id} />
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
