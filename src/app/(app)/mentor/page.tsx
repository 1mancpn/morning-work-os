import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { internPrisma } from "@/lib/intern-prisma";
import { getMentorInternshipIds } from "@/lib/internship/mentor";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { GraduationCap, Clock, ArrowRight, BookOpen, AlertCircle } from "lucide-react";
import { differenceInCalendarDays } from "date-fns";
import { formatThaiDate, cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_META: Record<string, { label: string; tone: string }> = {
  PENDING: { label: "รออนุมัติ", tone: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200" },
  ACTIVE: { label: "กำลังฝึก", tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200" },
  COMPLETED: { label: "จบแล้ว", tone: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200" },
  TERMINATED: { label: "ยุติ", tone: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200" },
};

export default async function MentorHome() {
  const session = await auth();
  const me = await prisma.user.findUnique({ where: { id: session!.user.id }, select: { email: true } });
  const ids = await getMentorInternshipIds(me?.email);

  const internships = await internPrisma.internship.findMany({
    where: { id: { in: ids } },
    include: {
      intern: { select: { id: true, name: true, nickname: true, email: true, image: true } },
      cohort: { select: { name: true } },
      university: { select: { name: true } },
      logbookEntries: { select: { hoursWorked: true, status: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  const pendingLogbooks = internships.reduce(
    (s, i) => s + i.logbookEntries.filter((l) => l.status === "SUBMITTED").length,
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="handshake"
        title="นักศึกษาของฉัน"
        description={`${internships.length} คนที่คุณเป็นพี่เลี้ยง${pendingLogbooks > 0 ? ` · ${pendingLogbooks} logbook รอรีวิว` : ""}`}
      />

      {pendingLogbooks > 0 && (
        <Link href="/mentor/logbook" className="group flex items-center gap-3 rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/[0.08] to-transparent px-4 py-3 transition hover:border-amber-500/50">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/15">
            <BookOpen className="size-5 text-amber-600 dark:text-amber-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-amber-700 dark:text-amber-100">มี {pendingLogbooks} logbook รอคุณรีวิว</div>
            <div className="text-[11px] text-amber-700 dark:text-amber-200/60">คลิกเพื่อดูรายการ</div>
          </div>
          <ArrowRight className="size-4 text-amber-600 dark:text-amber-300 transition group-hover:translate-x-0.5" />
        </Link>
      )}

      {internships.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center">
          <GraduationCap className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">ยังไม่มีนักศึกษาที่คุณเป็นพี่เลี้ยง</p>
        </div>
      ) : (
        <div className="space-y-2">
          {internships.map((i) => {
            const hoursLogged = i.logbookEntries.reduce((s, l) => s + l.hoursWorked, 0);
            const pct = i.requiredHours > 0 ? Math.min(100, Math.round((hoursLogged / i.requiredHours) * 100)) : 0;
            const daysLeft = i.endDate ? differenceInCalendarDays(i.endDate, new Date()) : null;
            const meta = STATUS_META[i.status] ?? STATUS_META.PENDING;
            const pending = i.logbookEntries.filter((l) => l.status === "SUBMITTED").length;
            return (
              <Link key={i.id} href={`/mentor/interns/${i.id}`}>
                <Card className="border-tint/10 bg-tint/[0.02] transition-colors hover:border-tint/20 hover:bg-tint/[0.04]">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Avatar className="size-11 shrink-0">
                        {i.intern.image && <AvatarImage src={i.intern.image} />}
                        <AvatarFallback className="bg-muted">{i.intern.name?.[0] ?? "?"}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-medium">{i.intern.name ?? i.intern.email}</span>
                          {i.intern.nickname && <span className="text-xs text-muted-foreground">({i.intern.nickname})</span>}
                          <Badge variant="outline" className={cn("text-[10px]", meta.tone)}>{meta.label}</Badge>
                          {pending > 0 && (
                            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/20 text-[10px] text-amber-700 dark:text-amber-200">
                              <AlertCircle className="mr-0.5 size-2.5" /> {pending} รอรีวิว
                            </Badge>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                          {i.university?.name && <span>🏛️ {i.university.name}</span>}
                          {i.program && <span>· {i.program}</span>}
                        </div>
                        {i.status === "ACTIVE" && (
                          <div className="mt-2 flex items-center gap-3">
                            <Progress value={pct} className="h-1.5 flex-1" />
                            <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                              {Math.round(hoursLogged)}/{i.requiredHours} ชม.
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="hidden shrink-0 items-end text-right sm:flex sm:flex-col">
                        {i.endDate && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="size-3" />
                            {daysLeft != null && daysLeft > 0 ? `อีก ${daysLeft} วัน` : "จบแล้ว"}
                          </span>
                        )}
                        {i.startDate && i.endDate && (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {formatThaiDate(i.startDate)} - {formatThaiDate(i.endDate)}
                          </span>
                        )}
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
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
