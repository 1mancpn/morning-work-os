import { notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { internPrisma } from "@/lib/intern-prisma";
import { getMentorInternshipIds } from "@/lib/mentor";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  ChevronLeft,
  GraduationCap,
  Mail,
  Phone,
  Calendar as CalendarIcon,
  Clock,
  BookOpen,
  MessageCircle,
} from "lucide-react";
import { formatThaiDate, formatTime, cn } from "@/lib/utils";
import { LogbookReviewPanel } from "@/components/mentor/logbook-review-panel";
import { CreateInternEventDialog } from "@/components/mentor/create-intern-event-dialog";
import { DeleteInternEventButton } from "@/components/mentor/delete-intern-event-button";

export const dynamic = "force-dynamic";

const LB_TONE: Record<string, string> = {
  DRAFT: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
  SUBMITTED: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300",
};

const LB_LABEL: Record<string, string> = {
  DRAFT: "ร่าง",
  SUBMITTED: "รอรีวิว",
  APPROVED: "อนุมัติ",
  REJECTED: "ปฏิเสธ",
};

export default async function MentorInternDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  // Access control
  const isAdmin = ["CEO", "ADMIN"].includes(session.user.role);
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true } });
  const mentorIds = await getMentorInternshipIds(me?.email);
  const mentorHasAccess = mentorIds.includes(id);
  if (!isAdmin && !mentorHasAccess) redirect("/dashboard");

  const internship = await internPrisma.internship.findUnique({
    where: { id },
    include: {
      intern: true,
      cohort: true,
      university: true,
      logbookEntries: {
        orderBy: { date: "desc" },
        include: { comments: { orderBy: { createdAt: "asc" } } },
        take: 30,
      },
      weeklyReports: { orderBy: { weekNumber: "desc" }, take: 8 },
      evaluations: { orderBy: { submittedAt: "desc" } },
    },
  });
  if (!internship) notFound();

  const upcomingEvents = await internPrisma.calendarEvent.findMany({
    where: { userId: internship.intern.id, start: { gte: new Date() } },
    orderBy: { start: "asc" },
    take: 10,
  });

  const hoursLogged = internship.logbookEntries.reduce((s, l) => s + l.hoursWorked, 0);
  const hoursPct = internship.requiredHours > 0 ? Math.min(100, Math.round((hoursLogged / internship.requiredHours) * 100)) : 0;
  const pending = internship.logbookEntries.filter((l) => l.status === "SUBMITTED").length;

  return (
    <div className="space-y-6">
      <Link href={isAdmin ? "/internship" : "/mentor"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> กลับ
      </Link>

      {/* Hero */}
      <Card className="border-tint/10 bg-gradient-to-br from-violet-500/[0.06] via-tint/[0.02] to-transparent">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <Avatar className="size-20 shrink-0">
              {internship.intern.image && <AvatarImage src={internship.intern.image} />}
              <AvatarFallback className="bg-muted text-2xl">{internship.intern.name?.[0] ?? "?"}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-semibold">{internship.intern.name ?? internship.intern.email}</h1>
                {internship.intern.nickname && <span className="text-sm text-muted-foreground">({internship.intern.nickname})</span>}
                <Badge variant="outline" className="border-violet-500/30 bg-violet-500/10 text-xs text-violet-600 dark:text-violet-300">
                  <GraduationCap className="mr-1 size-3" /> {internship.status}
                </Badge>
                {internship.cohort && (
                  <Badge variant="outline" className="border-tint/10 bg-tint/5 text-xs">{internship.cohort.name}</Badge>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Mail className="size-3.5" />{internship.intern.email}</span>
                {internship.intern.phone && <span className="flex items-center gap-1"><Phone className="size-3.5" />{internship.intern.phone}</span>}
                {internship.intern.birthday && (
                  <span className="flex items-center gap-1">🎂 {formatThaiDate(internship.intern.birthday)}</span>
                )}
                {internship.startDate && internship.endDate && (
                  <span className="flex items-center gap-1">
                    <CalendarIcon className="size-3.5" />
                    {formatThaiDate(internship.startDate)} - {formatThaiDate(internship.endDate)}
                  </span>
                )}
              </div>

              {/* Full academic info */}
              <div className="mt-3 grid gap-x-3 gap-y-1.5 rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-xs sm:grid-cols-2">
                {internship.studentCode && <InfoItem label="รหัส นศ." value={internship.studentCode} />}
                {internship.university?.name && <InfoItem label="มหาวิทยาลัย" value={internship.university.name} />}
                {internship.faculty && <InfoItem label="คณะ" value={internship.faculty} />}
                {internship.program && <InfoItem label="สาขา" value={internship.program} />}
                {internship.studyYear && <InfoItem label="ชั้นปี" value={`ปี ${internship.studyYear}`} />}
                {internship.gpa != null && <InfoItem label="GPA" value={internship.gpa.toFixed(2)} />}
                {internship.interest && <InfoItem label="ความสนใจ" value={internship.interest} fullWidth />}
                {internship.goals && <InfoItem label="เป้าหมาย" value={internship.goals} fullWidth />}
                {internship.intern.bio && <InfoItem label="แนะนำตัว" value={internship.intern.bio} fullWidth />}
              </div>

              {/* Advisor info */}
              {(internship.advisorName || internship.advisorEmail || internship.advisorPhone) && (
                <div className="mt-3 rounded-lg border border-violet-500/20 bg-violet-500/[0.03] p-3 text-xs">
                  <div className="mb-1.5 font-semibold text-violet-700 dark:text-violet-200">🎓 อาจารย์ที่ปรึกษา</div>
                  <div className="grid gap-1 sm:grid-cols-3">
                    {internship.advisorName && <div><span className="text-muted-foreground">ชื่อ:</span> {internship.advisorName}</div>}
                    {internship.advisorEmail && <div><span className="text-muted-foreground">Email:</span> {internship.advisorEmail}</div>}
                    {internship.advisorPhone && <div><span className="text-muted-foreground">โทร:</span> {internship.advisorPhone}</div>}
                  </div>
                </div>
              )}

              {/* Hours progress */}
              <div className="mt-4 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">ชั่วโมงฝึกงาน</span>
                  <span className="font-mono tabular-nums text-foreground">{Math.round(hoursLogged)}/{internship.requiredHours} ชม.</span>
                </div>
                <Progress value={hoursPct} className="h-2" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Grid: logbook + events/reports */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Logbook review */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="border-tint/10 bg-tint/[0.02]">
            <CardContent className="p-0">
              <div className="flex items-center justify-between border-b border-tint/10 px-4 py-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <BookOpen className="size-4" /> Logbook ({internship.logbookEntries.length})
                </h2>
                {pending > 0 && (
                  <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-300">
                    {pending} รอรีวิว
                  </Badge>
                )}
              </div>
              {internship.logbookEntries.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">ยังไม่มี logbook</p>
              ) : (
                <div className="divide-y divide-tint/5">
                  {internship.logbookEntries.map((e) => (
                    <div key={e.id} id={`logbook-${e.id}`} className="p-4">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{formatThaiDate(e.date)}</span>
                        <Badge variant="outline" className={cn("text-[10px]", LB_TONE[e.status])}>{LB_LABEL[e.status]}</Badge>
                        <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                          <Clock className="size-2.5" /> {e.hoursWorked} ชม.
                        </span>
                      </div>

                      <div className="space-y-2 text-xs text-muted-foreground">
                        <div>
                          <span className="text-muted-foreground">สรุป: </span>
                          <span className="whitespace-pre-line">{e.summary}</span>
                        </div>
                        {e.tasksDone && (
                          <div>
                            <span className="text-muted-foreground">งานที่ทำ: </span>
                            <span className="whitespace-pre-line">{e.tasksDone}</span>
                          </div>
                        )}
                        {e.learnings && (
                          <div>
                            <span className="text-muted-foreground">สิ่งที่เรียนรู้: </span>
                            <span className="whitespace-pre-line">{e.learnings}</span>
                          </div>
                        )}
                        {e.blockers && (
                          <div className="text-amber-600 dark:text-amber-300">
                            <span className="text-muted-foreground">ติดขัด: </span>
                            <span className="whitespace-pre-line">{e.blockers}</span>
                          </div>
                        )}
                      </div>

                      {e.reviewNote && (
                        <div className="mt-2 rounded-md border border-tint/5 bg-tint/[0.02] p-2 text-xs">
                          <span className="text-muted-foreground">รีวิว: </span>{e.reviewNote}
                        </div>
                      )}

                      {/* Comments */}
                      {e.comments.length > 0 && (
                        <div className="mt-3 space-y-1 border-t border-tint/5 pt-3">
                          {e.comments.map((c) => (
                            <div key={c.id} className="flex gap-2 text-xs">
                              <MessageCircle className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                              <div className="min-w-0 flex-1">
                                <span className="whitespace-pre-line text-muted-foreground">{c.body}</span>
                                <span className="ml-2 text-[10px] text-muted-foreground">{formatThaiDate(c.createdAt)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Actions */}
                      <LogbookReviewPanel internshipId={internship.id} entryId={e.id} currentStatus={e.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Weekly reports */}
          {internship.weeklyReports.length > 0 && (
            <Card className="border-tint/10 bg-tint/[0.02]">
              <CardContent className="p-0">
                <div className="border-b border-tint/10 px-4 py-3">
                  <h2 className="text-sm font-semibold">Weekly Reports ({internship.weeklyReports.length})</h2>
                </div>
                <div className="divide-y divide-tint/5">
                  {internship.weeklyReports.map((r) => (
                    <div key={r.id} className="p-4">
                      <div className="mb-1.5 flex items-center gap-2">
                        <span className="text-sm font-medium">สัปดาห์ {r.weekNumber}</span>
                        <Badge variant="outline" className={cn("text-[10px]", LB_TONE[r.status])}>{LB_LABEL[r.status]}</Badge>
                        <span className="text-[11px] text-muted-foreground">
                          {formatThaiDate(r.periodStart)} - {formatThaiDate(r.periodEnd)}
                        </span>
                      </div>
                      <div className="space-y-1 text-xs text-muted-foreground">
                        <div><span className="text-muted-foreground">Highlights: </span><span className="whitespace-pre-line">{r.highlights}</span></div>
                        {r.challenges && <div><span className="text-muted-foreground">Challenges: </span><span className="whitespace-pre-line">{r.challenges}</span></div>}
                        {r.nextWeekPlan && <div><span className="text-muted-foreground">Next: </span><span className="whitespace-pre-line">{r.nextWeekPlan}</span></div>}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Events */}
        <div className="space-y-6">
          <Card className="border-tint/10 bg-tint/[0.02]">
            <CardContent className="p-0">
              <div className="flex items-center justify-between border-b border-tint/10 px-4 py-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <CalendarIcon className="size-4 text-sky-600 dark:text-sky-300" /> Events
                </h3>
                <CreateInternEventDialog internshipId={internship.id} internName={internship.intern.name} />
              </div>
              {upcomingEvents.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">ไม่มีนัดหมาย</p>
              ) : (
                <div className="divide-y divide-tint/5">
                  {upcomingEvents.map((e) => (
                    <div key={e.id} className="p-3 text-xs">
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium">{e.title}</div>
                          <div className="mt-0.5 text-muted-foreground">
                            {formatThaiDate(e.start)} {!e.allDay && formatTime(e.start)}
                            {!e.allDay && ` - ${formatTime(e.end)}`}
                          </div>
                          {e.location && <div className="mt-0.5 text-muted-foreground">📍 {e.location}</div>}
                          {e.description && <p className="mt-1 whitespace-pre-line text-muted-foreground">{e.description}</p>}
                        </div>
                        <DeleteInternEventButton internshipId={internship.id} eventId={e.id} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-tint/10 bg-tint/[0.02]">
            <CardContent className="p-4 text-xs">
              <h3 className="mb-2 font-semibold">ข้อมูลพี่เลี้ยง</h3>
              <div className="space-y-1 text-muted-foreground">
                <div><span className="text-muted-foreground">ชื่อ: </span>{internship.mentorName ?? "—"}</div>
                <div><span className="text-muted-foreground">Email: </span>{internship.mentorEmail ?? "—"}</div>
                <div><span className="text-muted-foreground">โทร: </span>{internship.mentorPhone ?? "—"}</div>
              </div>
            </CardContent>
          </Card>

          {internship.evaluations.length > 0 && (
            <Card className="border-tint/10 bg-tint/[0.02]">
              <CardContent className="p-4 text-xs">
                <h3 className="mb-2 font-semibold">การประเมิน ({internship.evaluations.length})</h3>
                <div className="space-y-1.5">
                  {internship.evaluations.map((ev) => (
                    <div key={ev.id} className="rounded border border-tint/5 bg-tint/[0.02] p-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-600 dark:text-violet-300">
                          {ev.type}
                        </Badge>
                        <span className="text-muted-foreground">{formatThaiDate(ev.submittedAt)}</span>
                      </div>
                      {ev.overall && <p className="mt-1 text-muted-foreground">{ev.overall}</p>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoItem({ label, value, fullWidth }: { label: string; value: string; fullWidth?: boolean }) {
  return (
    <div className={cn("flex gap-2", fullWidth && "sm:col-span-2")}>
      <span className="shrink-0 text-muted-foreground">{label}:</span>
      <span className="min-w-0 flex-1 whitespace-pre-line text-foreground">{value}</span>
    </div>
  );
}
