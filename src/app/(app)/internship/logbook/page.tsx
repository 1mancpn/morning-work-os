import { requireActiveUser, ADMIN_ROLES } from "@/lib/auth-guard";
import Link from "next/link";
import { internPrisma } from "@/lib/intern-prisma";
import { PageHeader } from "@/components/page-header";
import { TabNav } from "@/components/tab-nav";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatThaiDate, cn } from "@/lib/utils";
import {
  BookOpen,
  Clock,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MessageSquare,
  Briefcase,
  Lightbulb,
} from "lucide-react";
import { differenceInDays, format, isToday, isYesterday } from "date-fns";
import { th } from "date-fns/locale";

export const dynamic = "force-dynamic";

const TONE: Record<string, { tone: string; label: string; icon: React.ElementType }> = {
  DRAFT: { tone: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", label: "ร่าง", icon: Clock },
  SUBMITTED: { tone: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300", label: "รอรีวิว", icon: AlertTriangle },
  APPROVED: { tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", label: "อนุมัติ", icon: CheckCircle2 },
  REJECTED: { tone: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300", label: "ปฏิเสธ", icon: XCircle },
};

function moodEmoji(m: number | null): string {
  if (!m) return "";
  return ["😞", "😕", "😐", "🙂", "😄"][m - 1] ?? "";
}

export default async function LogbookReviewPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  await requireActiveUser(ADMIN_ROLES);
  const sp = await searchParams;
  const filter = sp.filter ?? "pending";

  const where =
    filter === "all"
      ? {}
      : filter === "pending"
        ? { status: "SUBMITTED" as const }
        : { status: filter.toUpperCase() as "APPROVED" | "REJECTED" };

  const [entries, pending, approved, rejected, total] = await Promise.all([
    internPrisma.logbookEntry.findMany({
      where,
      include: {
        internship: {
          include: { intern: { select: { id: true, name: true, nickname: true, image: true, email: true } } },
        },
        comments: { select: { id: true } },
      },
      orderBy: [{ status: "asc" }, { date: "desc" }],
      take: 100,
    }),
    internPrisma.logbookEntry.count({ where: { status: "SUBMITTED" } }),
    internPrisma.logbookEntry.count({ where: { status: "APPROVED" } }),
    internPrisma.logbookEntry.count({ where: { status: "REJECTED" } }),
    internPrisma.logbookEntry.count(),
  ]);

  // Weekly throughput signal: entries in last 7 days
  const last7 = await internPrisma.logbookEntry.count({
    where: { createdAt: { gte: new Date(Date.now() - 7 * 86400000) } },
  });

  const filters = [
    { key: "pending", label: "รอรีวิว", count: pending, badge: "amber" as const },
    { key: "approved", label: "อนุมัติ", count: approved, badge: "emerald" as const },
    { key: "rejected", label: "ปฏิเสธ", count: rejected, badge: "red" as const },
    { key: "all", label: "ทั้งหมด", count: total },
  ];

  const pendingList = entries.filter((e) => e.status === "SUBMITTED");
  const oldestPendingDays =
    pendingList.length > 0 && filter === "pending"
      ? Math.max(...pendingList.map((e) => differenceInDays(new Date(), e.date)))
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="memo"
        title="Logbook Review"
        description={
          pending > 0
            ? `${pending} รายการรอคุณรีวิว · ${last7} entries ใน 7 วันที่ผ่านมา`
            : `ไม่มีรายการรอ · ${last7} entries ใน 7 วันที่ผ่านมา`
        }
      />

      {/* Stats bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={AlertTriangle} label="รอรีวิว" value={pending} tone={pending > 0 ? "warn" : "neutral"} />
        <StatCard icon={CheckCircle2} label="อนุมัติ" value={approved} tone="good" />
        <StatCard icon={XCircle} label="ปฏิเสธ" value={rejected} tone={rejected > 0 ? "bad" : "neutral"} />
        <StatCard icon={BookOpen} label="ทั้งหมด" value={total} tone="neutral" />
      </div>

      <TabNav
        basePath="/internship/logbook"
        paramName="filter"
        current={filter}
        tabs={filters}
      />

      {/* Oldest pending warning */}
      {filter === "pending" && oldestPendingDays >= 3 && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/[0.06] px-4 py-2.5 text-xs text-amber-700 dark:text-amber-200">
          <AlertTriangle className="size-4 shrink-0" />
          มีรายการรอรีวิวมา{" "}
          <span className="font-semibold text-amber-700 dark:text-amber-100">{oldestPendingDays} วัน</span> — ให้ feedback เร็วช่วย นศ. ไม่ปล่อยค้างครับ
        </div>
      )}

      {/* Empty state */}
      {entries.length === 0 ? (
        filter === "pending" ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.03] py-16 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/15">
              <Sparkles className="size-7 text-emerald-600 dark:text-emerald-300" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-emerald-700 dark:text-emerald-100">รีวิวเคลียร์แล้ว 🎉</h3>
            <p className="mt-1 text-sm text-muted-foreground">ไม่มี logbook รอรีวิว · ทำดีมาก!</p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center">
            <BookOpen className="size-10 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">ไม่มี logbook ที่ตรงเงื่อนไข</p>
          </div>
        )
      ) : (
        <div className="space-y-2">
          {entries.map((e) => {
            const meta = TONE[e.status] ?? TONE.SUBMITTED;
            const Icon = meta.icon;
            const waitingDays = differenceInDays(new Date(), e.date);
            const dateLabel = isToday(e.date)
              ? "วันนี้"
              : isYesterday(e.date)
                ? "เมื่อวาน"
                : format(e.date, "EEE d MMM", { locale: th });
            const urgent = e.status === "SUBMITTED" && waitingDays >= 3;

            return (
              <Link
                key={e.id}
                href={`/internship/interns/${e.internship.intern.id}#logbook-${e.id}`}
                className="block"
              >
                <Card
                  className={cn(
                    "border bg-tint/[0.02] transition-colors hover:bg-tint/[0.04]",
                    urgent ? "border-amber-500/30 hover:border-amber-500/50" : "border-tint/10 hover:border-tint/20",
                  )}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      {/* Date strip */}
                      <div className="flex min-w-[70px] shrink-0 flex-col items-center rounded-lg border border-tint/10 bg-tint/[0.02] px-2 py-1.5">
                        <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                          {format(e.date, "MMM", { locale: th })}
                        </span>
                        <span className="font-mono text-xl font-bold tabular-nums">
                          {format(e.date, "d")}
                        </span>
                        <span className="text-[9px] text-muted-foreground">
                          {format(e.date, "EEE", { locale: th })}
                        </span>
                      </div>

                      {/* Avatar */}
                      <Avatar className="size-9 shrink-0">
                        {e.internship.intern.image && <AvatarImage src={e.internship.intern.image} />}
                        <AvatarFallback className="bg-muted text-xs">
                          {e.internship.intern.name?.[0] ?? "?"}
                        </AvatarFallback>
                      </Avatar>

                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="truncate text-sm font-medium">
                            {e.internship.intern.name ?? e.internship.intern.email}
                          </span>
                          {e.internship.intern.nickname && (
                            <span className="text-[10px] text-muted-foreground">({e.internship.intern.nickname})</span>
                          )}
                          <Badge variant="outline" className={cn("gap-1 text-[10px]", meta.tone)}>
                            <Icon className="size-2.5" />
                            {meta.label}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">{dateLabel}</span>
                        </div>

                        {/* Meta row */}
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-0.5">
                            <Clock className="size-2.5" /> {e.hoursWorked} ชม.
                          </span>
                          {e.mood && (
                            <span className="flex items-center gap-0.5">
                              {moodEmoji(e.mood)} {e.mood}/5
                            </span>
                          )}
                          {e.comments.length > 0 && (
                            <span className="flex items-center gap-0.5">
                              <MessageSquare className="size-2.5" /> {e.comments.length}
                            </span>
                          )}
                          {e.blockers && (
                            <Badge variant="outline" className="border-orange-500/30 bg-orange-500/10 text-[9px] text-orange-600 dark:text-orange-300">
                              <AlertTriangle className="mr-0.5 size-2.5" /> ติดขัด
                            </Badge>
                          )}
                          {urgent && (
                            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/15 text-[9px] text-amber-700 dark:text-amber-200">
                              รอ {waitingDays} วัน
                            </Badge>
                          )}
                        </div>

                        {/* Summary */}
                        <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">{e.summary}</p>

                        {/* Inline preview for tasksDone/learnings (if space) */}
                        {(e.tasksDone || e.learnings) && (
                          <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                            {e.tasksDone && (
                              <span className="flex items-center gap-1">
                                <Briefcase className="size-2.5" />
                                <span className="line-clamp-1">{e.tasksDone}</span>
                              </span>
                            )}
                            {e.learnings && (
                              <span className="flex items-center gap-1">
                                <Lightbulb className="size-2.5" />
                                <span className="line-clamp-1">{e.learnings}</span>
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  tone: "good" | "warn" | "bad" | "neutral";
}) {
  const toneMap: Record<string, { bg: string; ring: string; text: string; icon: string }> = {
    good: { bg: "bg-emerald-500/[0.04]", ring: "border-emerald-500/20", text: "text-emerald-600 dark:text-emerald-300", icon: "text-emerald-600 dark:text-emerald-400" },
    warn: { bg: "bg-amber-500/[0.04]", ring: "border-amber-500/20", text: "text-amber-600 dark:text-amber-300", icon: "text-amber-600 dark:text-amber-400" },
    bad: { bg: "bg-red-500/[0.04]", ring: "border-red-500/20", text: "text-red-600 dark:text-red-300", icon: "text-red-600 dark:text-red-400" },
    neutral: { bg: "bg-tint/[0.02]", ring: "border-tint/10", text: "text-foreground", icon: "text-muted-foreground" },
  };
  const t = toneMap[tone];
  return (
    <div className={cn("flex items-center gap-3 rounded-xl border p-4", t.ring, t.bg)}>
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
        <Icon className={cn("size-5", t.icon)} />
      </div>
      <div>
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className={cn("text-xl font-semibold tabular-nums", t.text)}>{value}</div>
      </div>
    </div>
  );
}
