import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { internPrisma } from "@/lib/intern-prisma";
import { getMentorInternshipIds } from "@/lib/internship/mentor";
import { PageHeader } from "@/components/layout/page-header";
import { TabNav } from "@/components/layout/tab-nav";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatThaiDate, cn } from "@/lib/utils";
import { BookOpen, Clock, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

const TONE: Record<string, string> = {
  DRAFT: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
  SUBMITTED: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300",
};

const LABEL: Record<string, string> = {
  DRAFT: "ร่าง",
  SUBMITTED: "ส่งแล้ว",
  APPROVED: "อนุมัติ",
  REJECTED: "ปฏิเสธ",
};

export default async function MentorLogbookPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const session = await auth();
  const me = await prisma.user.findUnique({ where: { id: session!.user.id }, select: { email: true } });
  const ids = await getMentorInternshipIds(me?.email);

  const sp = await searchParams;
  const filter = sp.filter ?? "pending";
  const statusWhere = filter === "all" ? {} : filter === "pending" ? { status: "SUBMITTED" as const } : { status: filter.toUpperCase() as "APPROVED" | "REJECTED" };

  const entries = await internPrisma.logbookEntry.findMany({
    where: { internshipId: { in: ids }, ...statusWhere },
    include: { internship: { include: { intern: { select: { name: true, nickname: true, image: true, email: true } } } } },
    orderBy: [{ status: "asc" }, { date: "desc" }],
    take: 100,
  });

  const counts = await Promise.all([
    internPrisma.logbookEntry.count({ where: { internshipId: { in: ids }, status: "SUBMITTED" } }),
    internPrisma.logbookEntry.count({ where: { internshipId: { in: ids }, status: "APPROVED" } }),
    internPrisma.logbookEntry.count({ where: { internshipId: { in: ids }, status: "REJECTED" } }),
    internPrisma.logbookEntry.count({ where: { internshipId: { in: ids } } }),
  ]);
  const [pending, approved, rejected, total] = counts;

  const filters = [
    { key: "pending", label: "รอรีวิว", count: pending, badge: "amber" as const },
    { key: "approved", label: "อนุมัติแล้ว", count: approved, badge: "emerald" as const },
    { key: "rejected", label: "ปฏิเสธ", count: rejected, badge: "red" as const },
    { key: "all", label: "ทั้งหมด", count: total },
  ];

  return (
    <div className="space-y-6">
      <PageHeader emoji="memo" title="รีวิว Logbook" description={`${pending} รายการรอคุณรีวิว`} />

      <TabNav
        basePath="/mentor/logbook"
        paramName="filter"
        current={filter}
        tabs={filters}
      />

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center">
          <BookOpen className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">ไม่มี logbook ที่ตรงเงื่อนไข</p>
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((e) => (
            <Link key={e.id} href={`/mentor/interns/${e.internshipId}#logbook-${e.id}`}>
              <Card className="border-tint/10 bg-tint/[0.02] transition-colors hover:border-tint/20 hover:bg-tint/[0.04]">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar className="size-9 shrink-0">
                      {e.internship.intern.image && <AvatarImage src={e.internship.intern.image} />}
                      <AvatarFallback className="bg-muted text-xs">{e.internship.intern.name?.[0] ?? "?"}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">{e.internship.intern.name ?? e.internship.intern.email}</span>
                        <Badge variant="outline" className={cn("text-[10px]", TONE[e.status])}>{LABEL[e.status]}</Badge>
                        <span className="text-[11px] text-muted-foreground">{formatThaiDate(e.date)}</span>
                        <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                          <Clock className="size-2.5" /> {e.hoursWorked} ชม.
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{e.summary}</p>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
