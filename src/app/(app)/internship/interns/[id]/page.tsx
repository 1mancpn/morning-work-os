import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { internPrisma as prisma } from "@/lib/intern-prisma";
import type { Internship, User } from ".prisma/intern-client";
import { differenceInCalendarDays, startOfDay, subDays, format } from "date-fns";
import { th } from "date-fns/locale";
import { AvatarZoom } from "@/components/common/avatar-zoom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  ArrowLeft,
  Phone,
  Mail,
  GraduationCap,
  Calendar as CalendarIcon,
  Clock,
  BookOpen,
  Sparkles,
  CheckCircle2,
  Circle,
  AlertCircle,
  User as UserIcon,
  Trophy,
  MessageCircle,
  Cake,
  ScrollText,
  UsersRound,
  Activity,
  Hash,
} from "lucide-react";
import { formatThaiDate } from "@/lib/utils";
import { ApprovalActions } from "@/components/internship-admin/approval-actions";
import { BootstrapInternshipButton } from "@/components/internship-admin/bootstrap-internship-button";
import { CohortAssignDropdown } from "@/components/internship-admin/cohort-assign-dropdown";
import { MentorAssignDialog } from "@/components/internship-admin/mentor-assign-dialog";
import { LogbookReviewActions } from "@/components/internship-admin/logbook-review-actions";
import { LogbookComments } from "@/components/internship-admin/logbook-comments";
import { EvaluationDialog } from "@/components/internship-admin/evaluation-dialog";
import { InsightSummary } from "@/components/internship-admin/insight-summary";
import { AINarrative } from "@/components/internship-admin/ai-narrative";
import { Emoji } from "@/components/common/emoji";
import { moodFor, isBackdatedEntry, backdatedDays } from "@/lib/internship/moods";
import { computeInsights, VERDICT_META } from "@/lib/internship/insights";
import { INTERN_LINE_EMAIL_DOMAIN } from "@/lib/site-config";

export const dynamic = "force-dynamic";

const ACCOUNT_STATUS_STYLE: Record<string, string> = {
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200",
  APPROVED: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200",
  SUSPENDED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};

const ACCOUNT_STATUS_LABEL: Record<string, string> = {
  PENDING: "รออนุมัติบัญชี",
  APPROVED: "อนุมัติบัญชีแล้ว",
  REJECTED: "บัญชีถูกปฏิเสธ",
  SUSPENDED: "บัญชีถูกระงับ",
};

const INTERNSHIP_STATUS_STYLE: Record<string, string> = {
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200",
  ACTIVE: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200",
  COMPLETED: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200",
  TERMINATED: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200",
};

const INTERNSHIP_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอเริ่มฝึก",
  ACTIVE: "กำลังฝึก",
  COMPLETED: "จบแล้ว",
  TERMINATED: "ยุติการฝึก",
};

const LOG_STATUS_STYLE: Record<string, string> = {
  DRAFT: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
  SUBMITTED: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200",
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200",
};

const LEAVE_TYPE: Record<string, string> = {
  SICK: "🤒 ลาป่วย",
  PERSONAL: "📋 ลากิจ",
  EMERGENCY: "🚨 ฉุกเฉิน",
  OTHER: "อื่นๆ",
};

const LEAVE_STATUS_STYLE: Record<string, string> = {
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200",
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200",
  CANCELLED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};

export default async function InternDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) redirect("/dashboard");

  const { id } = await params;
  const todayStart = startOfDay(new Date());

  const [user, cohorts] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      include: {
        internship: {
          include: {
            university: true,
            cohort: true,
            logbookEntries: {
              orderBy: { date: "desc" },
              take: 14,
              include: {
                comments: {
                  orderBy: { createdAt: "asc" },
                  include: {
                    // pull author info via separate query (Prisma can't directly relate to User without FK)
                  },
                },
              },
            },
            weeklyReports: { orderBy: { weekNumber: "desc" }, take: 6 },
            evaluations: { orderBy: { submittedAt: "desc" } },
          },
        },
        leaveRequests: { orderBy: { createdAt: "desc" }, take: 10 },
        goals: { orderBy: [{ scope: "asc" }, { createdAt: "desc" }] },
        calendarEvents: {
          where: { start: { gte: todayStart } },
          orderBy: { start: "asc" },
          take: 6,
        },
        auditLogs: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    }),
    prisma.internCohort.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!user) notFound();
  // Allow any user with internship OR role=INTERN (some test admins may have internship records)
  if (user.role !== "INTERN" && !user.internship) notFound();

  const i = user.internship;

  // Fetch comment authors for the logbook entries
  const commentAuthorIds = i
    ? Array.from(new Set(i.logbookEntries.flatMap((e) => e.comments.map((c) => c.authorId))))
    : [];
  const commentAuthors = commentAuthorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: commentAuthorIds } },
        select: { id: true, name: true, nickname: true, image: true },
      })
    : [];
  const authorMap = new Map(commentAuthors.map((a) => [a.id, a]));

  // Pull ALL logbook entries for accurate insights
  const allEntriesForInsights = i
    ? await prisma.logbookEntry.findMany({
        where: { internshipId: i.id },
        select: {
          date: true,
          createdAt: true,
          hoursWorked: true,
          mood: true,
          status: true,
          blockers: true,
        },
      })
    : [];

  const insights = i
    ? computeInsights({
        startDate: i.startDate,
        endDate: i.endDate,
        requiredHours: i.requiredHours,
        entries: allEntriesForInsights,
      })
    : null;

  const [hoursAgg, totalLogs, weekLogs, moodAgg, calEventsCount, leavesAgg] =
    await Promise.all([
      i
        ? prisma.logbookEntry.aggregate({
            where: { internshipId: i.id, status: { in: ["SUBMITTED", "APPROVED"] } },
            _sum: { hoursWorked: true },
          })
        : Promise.resolve({ _sum: { hoursWorked: 0 } }),
      i ? prisma.logbookEntry.count({ where: { internshipId: i.id } }) : Promise.resolve(0),
      i
        ? prisma.logbookEntry.count({
            where: { internshipId: i.id, date: { gte: subDays(todayStart, 7) } },
          })
        : Promise.resolve(0),
      i
        ? prisma.logbookEntry.aggregate({
            where: { internshipId: i.id, mood: { not: null } },
            _avg: { mood: true },
            _count: { mood: true },
          })
        : Promise.resolve({ _avg: { mood: null }, _count: { mood: 0 } }),
      prisma.calendarEvent.count({ where: { userId: id } }),
      prisma.leaveRequest.aggregate({
        where: { userId: id, status: "APPROVED" },
        _sum: { days: true },
        _count: true,
      }),
    ]);

  const hours = hoursAgg._sum.hoursWorked ?? 0;
  const required = i?.requiredHours ?? 400;
  const pct = Math.min(100, Math.round((hours / required) * 100));
  const daysLeft = i?.endDate
    ? Math.max(0, differenceInCalendarDays(i.endDate, new Date()))
    : null;
  const totalDays =
    i?.startDate && i?.endDate ? differenceInCalendarDays(i.endDate, i.startDate) : null;
  const avgMood = moodAgg._avg.mood;
  const moodMeta = avgMood ? moodFor(Math.round(avgMood)) : null;

  // Onboarding progress
  const profileDone = !!user.name && !!user.phone && !!user.birthday;
  const educationDone =
    !!i?.universityId &&
    !!i?.faculty &&
    !!i?.program &&
    !!i?.studentCode &&
    !!i?.studyYear &&
    !!i?.advisorName &&
    !!i?.advisorEmail;
  const internshipDone = educationDone && !!i?.startDate && !!i?.endDate;
  const stepsDone = [profileDone, educationDone, internshipDone].filter(Boolean).length;

  return (
    <div className="space-y-5">
      <Link
        href="/internship"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> ภาพรวมนักศึกษา
      </Link>

      {/* HERO — gradient card with avatar + name + embedded progress ring */}
      <div className="relative overflow-hidden rounded-2xl border border-tint/10 bg-gradient-to-br from-emerald-500/[0.08] via-violet-500/[0.04] to-transparent p-6 md:p-8">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-20" />
        <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-[radial-gradient(circle,_oklch(0.75_0.2_160_/_15%),_transparent_70%)]" />

        <div className="relative flex flex-wrap items-start justify-between gap-6">
          {/* LEFT: profile */}
          <div className="flex min-w-0 flex-1 items-start gap-5">
            <div className="relative">
              <AvatarZoom
                src={user.image}
                fallback={user.name?.[0] ?? "?"}
                name={user.name}
                className="size-24 shrink-0 ring-4 ring-tint/10"
                fallbackClassName="bg-muted text-3xl"
              />
              {user.status === "APPROVED" && (
                <span className="pointer-events-none absolute -bottom-1 -right-1 flex size-7 items-center justify-center rounded-full border-2 border-border bg-emerald-500">
                  <CheckCircle2 className="size-4 text-foreground" />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold tracking-tight">
                  {user.name ?? "—"}
                </h1>
                {user.nickname && (
                  <span className="text-xl text-muted-foreground">({user.nickname})</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {i ? (
                  <Badge variant="outline" className={INTERNSHIP_STATUS_STYLE[i.status]}>
                    {INTERNSHIP_STATUS_LABEL[i.status] ?? i.status}
                  </Badge>
                ) : (
                  <Badge variant="outline" className={ACCOUNT_STATUS_STYLE[user.status]}>
                    {ACCOUNT_STATUS_LABEL[user.status] ?? user.status}
                  </Badge>
                )}
                {!i && user.status === "APPROVED" && (
                  <Badge
                    variant="outline"
                    className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-200"
                  >
                    ⚠ ยังไม่มี Internship record
                  </Badge>
                )}
                {i?.cohort && (
                  <Badge variant="outline" className="border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-200">
                    <UsersRound className="mr-1 size-3" /> {i.cohort.name}
                  </Badge>
                )}
                {insights && (
                  <Badge variant="outline" className={VERDICT_META[insights.verdict].tone}>
                    {VERDICT_META[insights.verdict].label}
                  </Badge>
                )}
              </div>
              {user.status === "REJECTED" && user.rejectedReason && (
                <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/[0.06] p-2.5 text-xs text-red-700 dark:text-red-200">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    <strong className="font-semibold">เหตุผลปฏิเสธ:</strong>{" "}
                    {user.rejectedReason}
                  </span>
                </div>
              )}
              {(i?.university || i?.faculty || i?.program) && (
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <GraduationCap className="size-4 text-emerald-600 dark:text-emerald-300" />
                  {i?.university?.name}
                  {i?.faculty && ` · ${i.faculty}`}
                  {i?.program && ` · ${i.program}`}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {user.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="size-3" /> {user.phone}
                  </span>
                )}
                {user.email.endsWith(`@${INTERN_LINE_EMAIL_DOMAIN}`) ? (
                  <span className="inline-flex items-center gap-1 rounded border border-[#06C755]/30 bg-[#06C755]/10 px-1.5 py-0.5 text-[#06C755]">
                    <MessageCircle className="size-3" /> LINE
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="size-3" /> {user.email}
                  </span>
                )}
                {i?.studentCode && (
                  <span className="inline-flex items-center gap-1">
                    <Hash className="size-3" /> {i.studentCode}
                  </span>
                )}
                {i?.studyYear && <span>ปี {i.studyYear}</span>}
                {i?.gpa && <span>GPA {i.gpa.toFixed(2)}</span>}
                {user.birthday && (
                  <span className="inline-flex items-center gap-1">
                    <Cake className="size-3" /> {formatThaiDate(user.birthday)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: progress ring */}
          {i && (
            <div className="relative shrink-0">
              <svg className="size-28 -rotate-90" viewBox="0 0 112 112">
                <circle
                  cx="56"
                  cy="56"
                  r="48"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  className="text-tint/10"
                />
                <circle
                  cx="56"
                  cy="56"
                  r="48"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={`${(pct / 100) * 301.6} 301.6`}
                  strokeLinecap="round"
                  className="text-emerald-600 dark:text-emerald-400"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-3xl font-bold">{pct}%</span>
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  ความคืบหน้า
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Quick stat tiles inside hero — always show */}
        <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <HeroStat
            icon={Clock}
            label="ชั่วโมง"
            value={i ? `${Math.round(hours)}` : "—"}
            sub={i ? `/${required}` : "ยังไม่เริ่ม"}
            tone="emerald"
          />
          <HeroStat
            icon={CalendarIcon}
            label="เหลือ"
            value={daysLeft !== null ? `${daysLeft}` : "—"}
            sub={daysLeft !== null ? "วัน" : "ยังไม่กำหนด"}
            tone="sky"
          />
          <HeroStat
            icon={BookOpen}
            label="Logbook"
            value={`${totalLogs}`}
            sub={`7d: ${weekLogs}`}
            tone="violet"
          />
          <HeroStat
            icon={Trophy}
            label="Health"
            value={insights ? `${insights.healthScore}` : "—"}
            sub="/100"
            tone="amber"
          />
        </div>
      </div>

      {/* APPROVAL + ONBOARDING PROGRESS (only when PENDING) */}
      {user.status === "PENDING" && (
        <Card
          className={`border ${
            user.approvalRequestedAt
              ? "border-emerald-500/30 bg-emerald-500/[0.04]"
              : "border-amber-500/30 bg-amber-500/[0.04]"
          }`}
        >
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <Badge
                variant="outline"
                className={
                  user.approvalRequestedAt
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200"
                }
              >
                {user.approvalRequestedAt ? "พร้อมอนุมัติ" : "ยังกรอก onboarding"}
              </Badge>
              <div className="flex items-center gap-1.5 text-xs">
                {[
                  { done: profileDone, label: "ส่วนตัว" },
                  { done: educationDone, label: "สถานศึกษา" },
                  { done: internshipDone, label: "การฝึก" },
                ].map((s, idx) => (
                  <div key={idx} className="flex items-center gap-1">
                    {s.done ? (
                      <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="size-3.5 text-muted-foreground" />
                    )}
                    <span className={s.done ? "text-muted-foreground" : "text-muted-foreground"}>{s.label}</span>
                  </div>
                ))}
                <span className="ml-1 text-muted-foreground">({stepsDone}/3)</span>
              </div>
            </div>
            <ApprovalActions userId={user.id} />
          </CardContent>
        </Card>
      )}

      {/* APPROVED but missing Internship record — legacy data fix */}
      {user.status === "APPROVED" && !i && (
        <Card className="border-amber-500/30 bg-amber-500/[0.04]">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-300" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-amber-700 dark:text-amber-100">
                  อนุมัติบัญชีแล้ว แต่ยังไม่มี Internship record
                </div>
                <div className="text-xs text-muted-foreground">
                  ลง logbook / ประเมินผลยังไม่ได้จนกว่าจะสร้าง record
                </div>
              </div>
            </div>
            <BootstrapInternshipButton userId={user.id} />
          </CardContent>
        </Card>
      )}

      {/* APPLICATION DATA — all onboarding fields */}
      <Section title="ข้อมูลจากการสมัคร (Onboarding)" icon={UserIcon} tone="sky">
        <div className="grid gap-5 md:grid-cols-3">
          {/* Personal */}
          <div className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-300">
              <UserIcon className="size-3" /> ข้อมูลส่วนตัว
            </h4>
            <dl className="space-y-1.5 text-sm">
              <Field label="ชื่อ-นามสกุล" value={user.name} />
              <Field label="ชื่อเล่น" value={user.nickname} />
              <Field label="เบอร์โทร" value={user.phone} />
              <Field label="Email" value={user.email.endsWith(`@${INTERN_LINE_EMAIL_DOMAIN}`) ? "ผ่าน LINE Login" : user.email} />
              <Field label="วันเกิด" value={user.birthday ? formatThaiDate(user.birthday) : null} />
              <Field label="LINE User ID" value={user.lineUserId} mono />
            </dl>
          </div>

          {/* Education */}
          <div className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
              <GraduationCap className="size-3" /> สถานศึกษา
            </h4>
            <dl className="space-y-1.5 text-sm">
              <Field label="มหาวิทยาลัย" value={i?.university?.name} />
              <Field label="คณะ" value={i?.faculty} />
              <Field label="สาขา / ภาควิชา" value={i?.program} />
              <Field label="รหัสนักศึกษา" value={i?.studentCode} mono />
              <Field label="ชั้นปี" value={i?.studyYear ? `ปี ${i.studyYear}` : null} />
              <Field label="GPA" value={i?.gpa ? i.gpa.toFixed(2) : null} mono />
            </dl>
          </div>

          {/* Internship */}
          <div className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300">
              <Clock className="size-3" /> รายละเอียดการฝึก
            </h4>
            <dl className="space-y-1.5 text-sm">
              <Field
                label="วันเริ่มฝึก"
                value={i?.startDate ? formatThaiDate(i.startDate) : null}
              />
              <Field
                label="วันสิ้นสุด"
                value={i?.endDate ? formatThaiDate(i.endDate) : null}
              />
              <Field
                label="ชั่วโมงหลักสูตร"
                value={i?.requiredHours ? `${i.requiredHours} ชม.` : null}
                mono
              />
              <Field label="กลุ่ม (Cohort)" value={i?.cohort?.name} />
              <Field label="สถานะ Internship" value={i?.status ? INTERNSHIP_STATUS_LABEL[i.status] ?? i.status : null} />
            </dl>
          </div>
        </div>

        {/* Advisor + Mentor inline */}
        <div className="grid gap-3 border-t border-tint/5 pt-4 md:grid-cols-2">
          <div className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-300">
              <GraduationCap className="size-3" /> อาจารย์ที่ปรึกษา (จากมหาวิทยาลัย)
            </h4>
            <dl className="space-y-1.5 text-sm">
              <Field label="ชื่อ" value={i?.advisorName} />
              <Field label="Email" value={i?.advisorEmail} />
              <Field label="เบอร์โทร" value={i?.advisorPhone} />
            </dl>
          </div>
          <div className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-300">
              <UserIcon className="size-3" /> พี่เลี้ยงในบริษัท (นศ. ระบุ)
            </h4>
            <dl className="space-y-1.5 text-sm">
              <Field label="ชื่อ" value={i?.mentorName} />
              <Field label="Email" value={i?.mentorEmail} />
              <Field label="เบอร์โทร" value={i?.mentorPhone} />
            </dl>
          </div>
        </div>

        {/* Interest — full width */}
        {i?.interest && (
          <div className="border-t border-tint/5 pt-4">
            <h4 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300">
              <Sparkles className="size-3" /> ความสนใจ / โปรเจกต์ที่อยากทำ
            </h4>
            <p className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3 text-sm leading-relaxed text-foreground">
              {i.interest}
            </p>
          </div>
        )}
      </Section>

      {/* PERSONAL TIMELINE + MOOD TREND */}
      <PersonalOverview user={user} internship={i} entries={allEntriesForInsights} />

      {/* INSIGHT SUMMARY (mentor view) */}
      <Section title="ภาพรวมและการประเมินอัตโนมัติ" icon={Activity} tone="emerald">
        {i && insights ? (
          <div className="space-y-4">
            <InsightSummary insights={insights} />
            {insights.totalLogs >= 3 && <AINarrative internshipId={i.id} />}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-amber-500/20 bg-amber-500/[0.04] p-5 text-center text-sm">
            <AlertCircle className="mx-auto mb-2 size-6 text-amber-600 dark:text-amber-400" />
            <p className="text-amber-700 dark:text-amber-100">
              ยังประเมินไม่ได้ — นักศึกษายังกรอก onboarding ไม่ครบ (ยังไม่มีข้อมูลการฝึก)
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              ระบบจะคำนวณ insights หลังจากนักศึกษากรอก step 2 (สถานศึกษา) + step 3 (รายละเอียดการฝึก)
            </p>
          </div>
        )}
      </Section>

      {/* EVALUATIONS */}
      <Section
        title={`ผลการประเมิน · ${i?.evaluations.length ?? 0}`}
        icon={Trophy}
        tone="amber"
      >
        {i ? (
          <EvaluationsList internshipId={i.id} evaluations={i.evaluations} />
        ) : (
          <div className="rounded-lg border border-dashed border-tint/10 py-6 text-center text-sm text-muted-foreground">
            ประเมินผลได้หลังจากนักศึกษามีข้อมูลการฝึกงาน
          </div>
        )}
      </Section>

      {/* MAIN GRID */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* LEFT: 2/3 */}
        <div className="space-y-5 lg:col-span-2">
          {/* Internship status */}
          {i && (
            <Section title="สถานะการฝึกงาน" icon={GraduationCap} tone="emerald">
              <div className="grid gap-3 sm:grid-cols-3">
                <ProgressTile
                  icon={Clock}
                  label="ชั่วโมงฝึก"
                  value={`${Math.round(hours)}`}
                  sub={`/${required} ชม.`}
                  pct={pct}
                />
                <ProgressTile
                  icon={CalendarIcon}
                  label="วันที่เหลือ"
                  value={daysLeft !== null ? `${daysLeft}` : "—"}
                  sub={totalDays ? `/${totalDays} วัน` : ""}
                  pct={
                    totalDays && daysLeft !== null
                      ? Math.round(((totalDays - daysLeft) / totalDays) * 100)
                      : 0
                  }
                />
                <ProgressTile
                  icon={BookOpen}
                  label="Logbook"
                  value={`${totalLogs}`}
                  sub={`(7 วัน: ${weekLogs})`}
                />
              </div>
              {i.startDate && i.endDate && (
                <div className="rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-xs text-muted-foreground">
                  ระยะเวลาฝึก:{" "}
                  <span className="font-mono text-foreground">
                    {formatThaiDate(i.startDate)} → {formatThaiDate(i.endDate)}
                  </span>
                </div>
              )}
              {totalDays !== null && totalDays >= 0 && required / (totalDays + 1) > 12 && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-200">
                  <AlertCircle className="size-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  <div>
                    <div className="font-medium">ข้อมูลดูไม่สมเหตุสมผล</div>
                    <div className="mt-0.5 text-amber-700 dark:text-amber-200/80">
                      ระยะเวลา {totalDays + 1} วัน กับ {required} ชม. คิดเป็น{" "}
                      <span className="font-mono">{(required / (totalDays + 1)).toFixed(1)}</span>{" "}
                      ชม./วัน (ปกติ ~8) — ควรให้ นศ. ตรวจสอบและแก้ไข
                    </div>
                  </div>
                </div>
              )}
            </Section>
          )}

          {/* People */}
          {i && (
            <Section
              title="ผู้ดูแลการฝึกงาน"
              icon={UserIcon}
              action={
                <MentorAssignDialog
                  internshipId={i.id}
                  initial={{
                    mentorName: i.mentorName,
                    mentorEmail: i.mentorEmail,
                    mentorPhone: i.mentorPhone,
                  }}
                />
              }
            >
              <div className="grid gap-3 md:grid-cols-2">
                <PersonCard
                  label="พี่เลี้ยงในบริษัท"
                  name={i.mentorName}
                  email={i.mentorEmail}
                  phone={i.mentorPhone}
                  empty="รอจับคู่ mentor"
                />
                <PersonCard
                  label="อาจารย์ที่ปรึกษา"
                  name={i.advisorName}
                  email={i.advisorEmail}
                  phone={i.advisorPhone}
                  empty="ยังไม่ระบุ"
                />
              </div>
            </Section>
          )}

          {/* Interest */}
          {i?.interest && (
            <Section title="ความสนใจ / โปรเจกต์ที่อยากทำ" icon={Sparkles} tone="amber">
              <p className="text-sm text-muted-foreground">{i.interest}</p>
            </Section>
          )}

          {/* Logbook */}
          {i && (
            <Section
              title={`Logbook ล่าสุด · ${i.logbookEntries.length}/${totalLogs}`}
              icon={BookOpen}
            >
              {i.logbookEntries.length === 0 ? (
                <Empty text="ยังไม่มี logbook" />
              ) : (
                <div className="space-y-2">
                  {i.logbookEntries.map((e) => (
                    <div
                      key={e.id}
                      id={`logbook-${e.id}`}
                      className="scroll-mt-24 rounded-lg border border-tint/5 bg-tint/[0.02] p-3"
                    >
                      <div className="flex flex-wrap items-start gap-3">
                        <div className="flex size-10 shrink-0 flex-col items-center justify-center rounded border border-tint/10 bg-tint/[0.02]">
                          <span className="text-[9px] font-mono text-muted-foreground">
                            {format(e.date, "MMM", { locale: th })}
                          </span>
                          <span className="text-sm font-semibold">{format(e.date, "d")}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] text-muted-foreground">
                              {format(e.date, "EEEE", { locale: th })}
                            </span>
                            <Badge
                              variant="outline"
                              className="border-tint/10 bg-tint/5 font-mono text-xs"
                            >
                              {e.hoursWorked} ชม.
                            </Badge>
                            {moodFor(e.mood) && (
                              <Emoji name={moodFor(e.mood)!.name} size={16} />
                            )}
                            <Badge variant="outline" className={LOG_STATUS_STYLE[e.status]}>
                              {e.status}
                            </Badge>
                            {isBackdatedEntry(e.date, e.createdAt) ? (
                              <Badge
                                variant="outline"
                                className="border-orange-500/30 bg-orange-500/10 text-[10px] text-orange-700 dark:text-orange-200"
                              >
                                ⏪ ย้อนหลัง {backdatedDays(e.date, e.createdAt)} วัน
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-200"
                              >
                                ส่งวันเดียวกัน
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-foreground">{e.summary}</p>
                          {(e.tasksDone || e.learnings || e.blockers) && (
                            <div className="mt-3 grid gap-3 sm:grid-cols-3">
                              {e.tasksDone && (
                                <DetailBlock
                                  label="งานที่เสร็จ"
                                  icon={CheckCircle2}
                                  tone="emerald"
                                  content={e.tasksDone}
                                />
                              )}
                              {e.learnings && (
                                <DetailBlock
                                  label="เรียนรู้"
                                  icon={Sparkles}
                                  tone="amber"
                                  content={e.learnings}
                                />
                              )}
                              {e.blockers && (
                                <DetailBlock
                                  label="ติดปัญหา"
                                  icon={AlertCircle}
                                  tone="red"
                                  content={e.blockers}
                                />
                              )}
                            </div>
                          )}
                          {e.reviewNote && (
                            <div className="mt-2 rounded border border-red-500/20 bg-red-500/[0.05] p-2 text-xs text-red-700 dark:text-red-200">
                              <strong>หมายเหตุ:</strong> {e.reviewNote}
                            </div>
                          )}
                          <LogbookComments
                            logbookId={e.id}
                            currentUserId={session.user.id}
                            canManageAll
                            comments={e.comments.map((c) => ({
                              ...c,
                              author: authorMap.get(c.authorId),
                            }))}
                          />
                        </div>
                        {e.status === "SUBMITTED" && <LogbookReviewActions id={e.id} />}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          )}

          {/* Weekly Reports */}
          {i && i.weeklyReports.length > 0 && (
            <Section title="Weekly Reports" icon={ScrollText} tone="violet">
              <div className="space-y-2">
                {i.weeklyReports.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-sm"
                  >
                    <div className="mb-1 flex items-center gap-2">
                      <Badge variant="outline" className="border-tint/10 bg-tint/5 text-xs">
                        Week {w.weekNumber}
                      </Badge>
                      <Badge variant="outline" className={LOG_STATUS_STYLE[w.status]}>
                        {w.status}
                      </Badge>
                      <span className="ml-auto text-[11px] text-muted-foreground">
                        {formatThaiDate(w.periodStart)} → {formatThaiDate(w.periodEnd)}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{w.highlights}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Leaves */}
          <Section title={`คำขอลา · ${user.leaveRequests.length}`} icon={CalendarIcon}>
            {user.leaveRequests.length === 0 ? (
              <Empty text="ยังไม่มีคำขอลา" />
            ) : (
              <div className="space-y-2">
                {user.leaveRequests.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-sm"
                  >
                    <span className="font-medium">{LEAVE_TYPE[l.type] ?? l.type}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {formatThaiDate(l.startDate)} → {formatThaiDate(l.endDate)}
                    </span>
                    <Badge variant="outline" className="border-tint/10 bg-tint/5 text-[10px]">
                      {l.days} วัน
                    </Badge>
                    <Badge variant="outline" className={`ml-auto ${LEAVE_STATUS_STYLE[l.status]}`}>
                      {l.status}
                    </Badge>
                  </div>
                ))}
                {user.leaveRequests.some((l) => l.status === "PENDING") && (
                  <Link href="/internship/leaves">
                    <Button variant="outline" size="sm" className="mt-1 w-full">
                      ไปอนุมัติคำขอลา →
                    </Button>
                  </Link>
                )}
              </div>
            )}
          </Section>

          {/* Internship project goals */}
          <Section
            title={`เป้าหมายโครงงานฝึกงาน · ${user.goals.filter((g) => g.scope === "INTERNSHIP_PROJECT").length}`}
            icon={Trophy}
            tone="amber"
          >
            {user.goals.filter((g) => g.scope === "INTERNSHIP_PROJECT").length === 0 ? (
              <Empty text="ยังไม่ได้ตั้งเป้าหมายระยะยาว" />
            ) : (
              <div className="space-y-2">
                {user.goals
                  .filter((g) => g.scope === "INTERNSHIP_PROJECT")
                  .map((g) => (
                    <GoalRow key={g.id} goal={g} />
                  ))}
              </div>
            )}
          </Section>

          {/* Weekly goals — grouped by week */}
          <Section
            title={`เป้าหมายรายสัปดาห์ · ${user.goals.filter((g) => g.scope === "WEEKLY").length}`}
            icon={Sparkles}
            tone="violet"
          >
            {user.goals.filter((g) => g.scope === "WEEKLY").length === 0 ? (
              <Empty text="ยังไม่ได้ตั้งเป้าหมายรายสัปดาห์" />
            ) : (
              <WeeklyGoalsByPeriod
                goals={user.goals.filter((g) => g.scope === "WEEKLY")}
              />
            )}
          </Section>

          {/* Upcoming calendar events */}
          <Section
            title={`กิจกรรมในปฏิทิน · ${user.calendarEvents.length}`}
            icon={CalendarIcon}
          >
            {user.calendarEvents.length === 0 ? (
              <Empty text="ไม่มีกิจกรรมในอนาคต" />
            ) : (
              <div className="space-y-2">
                {user.calendarEvents.map((e) => (
                  <div
                    key={e.id}
                    className="flex items-start gap-3 rounded-lg border border-tint/5 bg-tint/[0.02] p-3"
                  >
                    <div className="flex size-10 shrink-0 flex-col items-center justify-center rounded border border-tint/10 bg-tint/[0.02]">
                      <span className="text-[9px] font-mono text-muted-foreground">
                        {format(e.start, "MMM", { locale: th })}
                      </span>
                      <span className="text-sm font-semibold">{format(e.start, "d")}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{e.title}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {e.allDay
                          ? "ทั้งวัน"
                          : `${format(e.start, "HH:mm")} - ${format(e.end, "HH:mm")}`}
                        {e.location && ` · ${e.location}`}
                      </div>
                      {e.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {e.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>

        {/* RIGHT: aside 1/3 */}
        <aside className="space-y-5">
          {/* Cohort assign */}
          {i && (
            <Section title="กลุ่ม (Cohort)" icon={UsersRound} tone="violet">
              <div className="flex items-center justify-between gap-2">
                {i.cohort ? (
                  <Badge variant="outline" className="border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-200">
                    {i.cohort.name}
                  </Badge>
                ) : (
                  <span className="text-sm italic text-muted-foreground">ยังไม่จัดกลุ่ม</span>
                )}
                <CohortAssignDropdown
                  internshipId={i.id}
                  currentCohortId={i.cohortId}
                  cohorts={cohorts}
                />
              </div>
            </Section>
          )}

          {/* Quick stats */}
          <Section title="สถิติ" icon={Activity}>
            <div className="grid grid-cols-2 gap-2 text-center">
              <StatTile
                icon={moodMeta?.name}
                emoji={moodMeta ? <Emoji name={moodMeta.name} size={20} /> : null}
                label="Mood เฉลี่ย"
                value={
                  avgMood
                    ? `${avgMood.toFixed(1)}/5`
                    : "—"
                }
                sub={`${moodAgg._count.mood} entries`}
              />
              <StatTile
                icon="leaves"
                emoji={null}
                label="ลาที่อนุมัติ"
                value={`${leavesAgg._sum.days ?? 0}`}
                sub={`${leavesAgg._count} ครั้ง`}
              />
              <StatTile
                icon="cal"
                emoji={null}
                label="กิจกรรมในปฏิทิน"
                value={`${calEventsCount}`}
                sub="(ทั้งหมด)"
              />
              <StatTile
                icon="goals"
                emoji={null}
                label="เป้าหมายสำเร็จ"
                value={`${user.goals.filter((g) => g.status === "ACHIEVED").length}`}
                sub={`/${user.goals.length}`}
              />
            </div>
          </Section>

          {/* Audit log */}
          {user.auditLogs.length > 0 && (
            <Section title="Activity ล่าสุด" icon={Activity}>
              <ul className="space-y-1.5 text-xs">
                {user.auditLogs.slice(0, 8).map((a) => (
                  <li key={a.id} className="flex justify-between gap-2 border-b border-tint/5 pb-1.5 last:border-0">
                    <span className="text-muted-foreground">{a.action}</span>
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                      {format(a.createdAt, "d MMM HH:mm", { locale: th })}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </aside>
      </div>
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  tone,
  action,
  children,
}: {
  title: string;
  icon: React.ElementType;
  tone?: "emerald" | "amber" | "violet" | "rose" | "sky";
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const tones: Record<string, { text: string; bg: string; border: string }> = {
    emerald: {
      text: "text-emerald-600 dark:text-emerald-300",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/30",
    },
    amber: {
      text: "text-amber-600 dark:text-amber-300",
      bg: "bg-amber-500/10",
      border: "border-amber-500/30",
    },
    violet: {
      text: "text-violet-600 dark:text-violet-300",
      bg: "bg-violet-500/10",
      border: "border-violet-500/30",
    },
    rose: {
      text: "text-rose-600 dark:text-rose-300",
      bg: "bg-rose-500/10",
      border: "border-rose-500/30",
    },
    sky: {
      text: "text-sky-600 dark:text-sky-300",
      bg: "bg-sky-500/10",
      border: "border-sky-500/30",
    },
  };
  const t = tone ? tones[tone] : { text: "text-muted-foreground", bg: "bg-tint/5", border: "border-tint/10" };
  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2.5">
            <span className={`flex size-8 items-center justify-center rounded-lg border ${t.bg} ${t.border}`}>
              <Icon className={`size-4 ${t.text}`} />
            </span>
            <span className="text-base font-semibold text-foreground">{title}</span>
          </h2>
          {action}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function ProgressTile({
  icon: Icon,
  label,
  value,
  sub,
  pct,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  pct?: number;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-tint/5 bg-tint/[0.02] p-3">
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <Icon className="size-3.5" /> {label}
        </span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-xl font-bold tabular-nums text-foreground">{value}</span>
        {sub && <span className="text-[11px] text-muted-foreground">{sub}</span>}
      </div>
      {pct !== undefined && <Progress value={pct} className="h-1.5" />}
    </div>
  );
}

function PersonCard({
  label,
  name,
  email,
  phone,
  empty,
}: {
  label: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  empty: string;
}) {
  return (
    <div className="rounded-lg border border-tint/5 bg-tint/[0.02] p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      {name ? (
        <div className="mt-1 space-y-0.5">
          <div className="text-sm font-semibold">{name}</div>
          {email && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Mail className="size-3" /> {email}
            </div>
          )}
          {phone && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Phone className="size-3" /> {phone}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-1 text-sm italic text-muted-foreground">{empty}</div>
      )}
    </div>
  );
}

function StatTile({
  emoji,
  label,
  value,
  sub,
}: {
  icon: string | undefined;
  emoji: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-lg border border-tint/5 bg-tint/[0.02] p-2.5">
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
        {emoji}
      </div>
      <div className="mt-1 text-lg font-bold tabular-nums">{value}</div>
      <div className="text-[10px] text-muted-foreground">{sub}</div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-tint/10 py-6 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function GoalRow({
  goal,
}: {
  goal: { id: string; title: string; description: string | null; status: string; progress: number };
}) {
  const achieved = goal.status === "ACHIEVED";
  return (
    <div
      className={`rounded-lg border p-3 text-sm ${
        achieved
          ? "border-emerald-500/30 bg-emerald-500/[0.05]"
          : "border-tint/5 bg-tint/[0.02]"
      }`}
    >
      <div className="flex items-center gap-3">
        <span className={achieved ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}>
          {achieved ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
        </span>
        <span className={`flex-1 truncate ${achieved ? "line-through text-muted-foreground" : ""}`}>
          {goal.title}
        </span>
        <div className="flex items-center gap-2">
          <Progress value={goal.progress} className="h-1 w-20" />
          <span className="w-9 text-right font-mono text-[11px] text-muted-foreground">
            {goal.progress}%
          </span>
        </div>
      </div>
      {goal.description && (
        <p className="ml-7 mt-1 text-xs text-muted-foreground">{goal.description}</p>
      )}
    </div>
  );
}

function WeeklyGoalsByPeriod({
  goals,
}: {
  goals: Array<{
    id: string;
    title: string;
    description: string | null;
    status: string;
    progress: number;
    periodStart: Date;
    periodEnd: Date;
  }>;
}) {
  const grouped = new Map<string, typeof goals>();
  for (const g of goals) {
    const k = g.periodStart.toISOString();
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k)!.push(g);
  }
  const periods = Array.from(grouped.entries()).sort(
    (a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime(),
  );

  return (
    <div className="space-y-3">
      {periods.map(([k, items]) => {
        const achieved = items.filter((g) => g.status === "ACHIEVED").length;
        const avg = Math.round(items.reduce((s, g) => s + g.progress, 0) / items.length);
        return (
          <div key={k} className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">
                สัปดาห์ {format(new Date(k), "d MMM", { locale: th })} -{" "}
                {format(items[0].periodEnd, "d MMM", { locale: th })}
              </span>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="border-tint/10 bg-tint/5 text-[10px]">
                  {achieved}/{items.length} สำเร็จ
                </Badge>
                <span className="font-mono text-xs text-muted-foreground">{avg}%</span>
              </div>
            </div>
            <div className="space-y-1.5">
              {items.map((g) => {
                const a = g.status === "ACHIEVED";
                return (
                  <div key={g.id} className="flex items-center gap-2 text-sm">
                    <span className={a ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}>
                      {a ? "✓" : "○"}
                    </span>
                    <span className={`flex-1 truncate ${a ? "line-through text-muted-foreground" : "text-muted-foreground"}`}>
                      {g.title}
                    </span>
                    <Progress value={g.progress} className="h-1 w-16" />
                    <span className="w-8 text-right font-mono text-[10px] text-muted-foreground">
                      {g.progress}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PersonalOverview({
  user,
  internship,
  entries,
}: {
  user: User;
  internship: Internship | null;
  entries: Array<{ date: Date; mood: number | null; hoursWorked: number }>;
}) {
  const today = new Date();
  const createdAt = user.createdAt;
  const memberDays = Math.max(
    0,
    Math.round((today.getTime() - createdAt.getTime()) / 86400000),
  );

  // Age from birthday
  let age: number | null = null;
  if (user.birthday) {
    const b = new Date(user.birthday);
    age = today.getFullYear() - b.getFullYear();
    const m = today.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  }

  // Days into internship
  let internshipDay: number | null = null;
  let internshipTotal: number | null = null;
  if (internship?.startDate && internship?.endDate) {
    const start = new Date(internship.startDate);
    const end = new Date(internship.endDate);
    internshipTotal = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / 86400000),
    );
    internshipDay = Math.max(
      0,
      Math.round((today.getTime() - start.getTime()) / 86400000),
    );
    if (internshipDay > internshipTotal) internshipDay = internshipTotal;
  }

  // Mood trend — last 14 entries sorted ascending for chart
  const moodTrend = entries
    .filter((e) => e.mood !== null)
    .slice(-14)
    .reverse();

  const hasContent = user.bio || moodTrend.length > 0 || internshipDay !== null;
  if (!hasContent && !age) return null;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {/* Timeline / Journey card */}
      <div className="relative overflow-hidden rounded-xl border border-tint/10 bg-gradient-to-br from-sky-500/[0.06] via-tint/[0.02] to-transparent p-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10">
            <Activity className="size-4 text-sky-600 dark:text-sky-300" />
          </span>
          <h3 className="text-base font-semibold">Journey ส่วนตัว</h3>
        </div>

        {internshipDay !== null && internshipTotal !== null ? (
          <div className="mb-3 rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-muted-foreground">วันที่ของการฝึก</span>
              <span className="text-xs text-muted-foreground">
                {internshipDay}/{internshipTotal} วัน
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-tint/5">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-emerald-400"
                  style={{ width: `${Math.min(100, (internshipDay / internshipTotal) * 100)}%` }}
                />
              </div>
              <span className="font-mono text-xs text-muted-foreground">
                {Math.round((internshipDay / internshipTotal) * 100)}%
              </span>
            </div>
          </div>
        ) : null}

        <ul className="space-y-2 text-sm">
          <TimelineItem
            label="สมัครเข้าระบบ"
            date={user.createdAt}
            sub={`${memberDays} วันที่แล้ว`}
            done
          />
          {user.lineLinkedAt && (
            <TimelineItem label="เชื่อม LINE" date={user.lineLinkedAt} done />
          )}
          {user.rulesAcceptedAt && (
            <TimelineItem label="ยินยอมระเบียบ" date={user.rulesAcceptedAt} done />
          )}
          {user.approvalRequestedAt && (
            <TimelineItem label="ส่งคำขออนุมัติ" date={user.approvalRequestedAt} done />
          )}
          {user.approvedAt && (
            <TimelineItem label="Admin อนุมัติ" date={user.approvedAt} done />
          )}
          {internship?.startDate && (
            <TimelineItem
              label="วันเริ่มฝึก"
              date={internship.startDate}
              done={new Date(internship.startDate) <= today}
              upcoming={new Date(internship.startDate) > today}
            />
          )}
          {internship?.endDate && (
            <TimelineItem
              label="วันสิ้นสุดฝึก"
              date={internship.endDate}
              done={new Date(internship.endDate) <= today}
              upcoming={new Date(internship.endDate) > today}
            />
          )}
        </ul>

        {user.bio && (
          <div className="mt-4 rounded-lg border border-tint/5 bg-tint/[0.02] p-3">
            <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              แนะนำตัว
            </div>
            <p className="text-sm text-muted-foreground">{user.bio}</p>
          </div>
        )}

        {age && (
          <div className="mt-3 text-xs text-muted-foreground">🎂 อายุ {age} ปี</div>
        )}
      </div>

      {/* Mood trend card */}
      <div className="relative overflow-hidden rounded-xl border border-tint/10 bg-gradient-to-br from-amber-500/[0.06] via-tint/[0.02] to-transparent p-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10">
            <Sparkles className="size-4 text-amber-600 dark:text-amber-300" />
          </span>
          <h3 className="text-base font-semibold">Mood ช่วง 14 วันล่าสุด</h3>
        </div>

        {moodTrend.length === 0 ? (
          <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-tint/10 text-sm text-muted-foreground">
            ยังไม่มี mood data
          </div>
        ) : (
          <>
            <div className="flex items-end gap-1.5 h-32">
              {moodTrend.map((e, idx) => {
                const m = moodFor(e.mood);
                const heightPct = ((e.mood ?? 3) / 5) * 100;
                const tone =
                  e.mood === 5
                    ? "bg-violet-400"
                    : e.mood === 4
                      ? "bg-emerald-400"
                      : e.mood === 3
                        ? "bg-amber-400"
                        : e.mood === 2
                          ? "bg-orange-400"
                          : "bg-red-400";
                return (
                  <div key={idx} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      title={`${format(e.date, "d MMM", { locale: th })} · ${m?.label ?? "-"}`}
                      className={`w-full rounded-t ${tone} opacity-80 transition-opacity hover:opacity-100`}
                      style={{ height: `${heightPct}%`, minHeight: "4px" }}
                    />
                    <span className="text-[9px] text-muted-foreground">
                      {format(e.date, "d", { locale: th })}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                เฉลี่ย{" "}
                <strong className="text-foreground">
                  {(
                    moodTrend.reduce((s, e) => s + (e.mood ?? 0), 0) / moodTrend.length
                  ).toFixed(1)}
                  /5
                </strong>
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                😞 → 🤩
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function TimelineItem({
  label,
  date,
  sub,
  done,
  upcoming,
}: {
  label: string;
  date: Date;
  sub?: string;
  done?: boolean;
  upcoming?: boolean;
}) {
  return (
    <li className="flex items-center gap-2">
      <span
        className={`size-2 shrink-0 rounded-full ${
          done ? "bg-emerald-400" : upcoming ? "bg-sky-400" : "bg-zinc-600"
        }`}
      />
      <span className={`flex-1 text-sm ${done ? "text-foreground" : "text-muted-foreground"}`}>
        {label}
      </span>
      <span className="text-[11px] text-muted-foreground">
        {format(date, "d MMM yy", { locale: th })}
        {sub && ` · ${sub}`}
      </span>
    </li>
  );
}

function Field({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | null | undefined;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-2 border-b border-tint/5 pb-1.5 last:border-0">
      <dt className="shrink-0 text-[11px] text-muted-foreground">{label}</dt>
      <dd
        className={`min-w-0 flex-1 text-right ${mono ? "font-mono" : ""} ${
          value ? "text-foreground" : "italic text-muted-foreground"
        }`}
      >
        {value || "ยังไม่ระบุ"}
      </dd>
    </div>
  );
}

function HeroStat({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  tone: "emerald" | "sky" | "violet" | "amber";
}) {
  const tones = {
    emerald: "border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-600 dark:text-emerald-300",
    sky: "border-sky-500/30 bg-sky-500/[0.08] text-sky-600 dark:text-sky-300",
    violet: "border-violet-500/30 bg-violet-500/[0.08] text-violet-600 dark:text-violet-300",
    amber: "border-amber-500/30 bg-amber-500/[0.08] text-amber-600 dark:text-amber-300",
  };
  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.03] p-3 backdrop-blur">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
        <div className={`flex size-6 items-center justify-center rounded border ${tones[tone]}`}>
          <Icon className="size-3.5" />
        </div>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-bold tabular-nums">{value}</span>
        {sub && <span className="text-[11px] text-muted-foreground">{sub}</span>}
      </div>
    </div>
  );
}

function DetailBlock({
  label,
  icon: Icon,
  tone,
  content,
}: {
  label: string;
  icon: React.ElementType;
  tone: "emerald" | "amber" | "red";
  content: string;
}) {
  const tones = {
    emerald: { icon: "text-emerald-600 dark:text-emerald-300", iconBg: "border-emerald-500/30 bg-emerald-500/10", label: "text-emerald-700 dark:text-emerald-200" },
    amber: { icon: "text-amber-600 dark:text-amber-300", iconBg: "border-amber-500/30 bg-amber-500/10", label: "text-amber-700 dark:text-amber-200" },
    red: { icon: "text-red-600 dark:text-red-300", iconBg: "border-red-500/30 bg-red-500/10", label: "text-red-700 dark:text-red-200" },
  };
  const t = tones[tone];
  return (
    <div className="rounded-lg border border-tint/5 bg-tint/[0.02] p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className={`flex size-5 items-center justify-center rounded-full border ${t.iconBg}`}>
          <Icon className={`size-3 ${t.icon}`} />
        </span>
        <span className={`text-xs font-medium ${t.label}`}>{label}</span>
      </div>
      <p className="whitespace-pre-wrap text-sm text-foreground">{content}</p>
    </div>
  );
}

const EVAL_TYPE_LABEL: Record<string, string> = {
  MID_TERM: "🌗 Mid-term",
  FINAL: "🏁 Final",
  ADVISOR_VISIT: "🎓 อาจารย์เยี่ยม",
};

function EvaluationsList({
  internshipId,
  evaluations,
}: {
  internshipId: string;
  evaluations: Array<{
    id: string;
    type: string;
    scores: unknown;
    strengths: string | null;
    improvements: string | null;
    overall: string | null;
    submittedAt: Date;
  }>;
}) {
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <EvaluationDialog internshipId={internshipId} />
      </div>
      {evaluations.length === 0 ? (
        <div className="rounded-lg border border-dashed border-tint/10 py-6 text-center text-sm text-muted-foreground">
          ยังไม่มีการประเมิน — กดปุ่ม &ldquo;ประเมินผล&rdquo; ด้านบน
        </div>
      ) : (
        evaluations.map((e) => {
          const scores = (e.scores as Record<string, unknown> | null) ?? {};
          const passed = scores._passed === true;
          const passedField = scores._passed === false;
          const numericScores = Object.entries(scores).filter(([k]) => !k.startsWith("_"));
          const total = numericScores.reduce((s, [, v]) => s + Number(v ?? 0), 0);
          const max = numericScores.length * 5;
          const pct = max > 0 ? Math.round((total / max) * 100) : 0;
          return (
            <div
              key={e.id}
              className="rounded-lg border border-tint/10 bg-tint/[0.02] p-4"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="font-medium">
                  {EVAL_TYPE_LABEL[e.type] ?? e.type}
                </span>
                {passed && (
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-xs text-emerald-700 dark:text-emerald-200">
                    ✅ ผ่าน
                  </span>
                )}
                {passedField && (
                  <span className="rounded border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 text-xs text-red-700 dark:text-red-200">
                    ❌ ไม่ผ่าน
                  </span>
                )}
                <span className="ml-auto font-mono text-sm">
                  <span className="text-base font-bold">{total}</span>
                  <span className="text-muted-foreground">/{max}</span>
                  <span className="ml-1 text-xs text-muted-foreground">({pct}%)</span>
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {e.submittedAt.toLocaleDateString("th-TH")}
                </span>
                <EvaluationDialog
                  internshipId={internshipId}
                  initial={{
                    id: e.id,
                    type: e.type,
                    scores: Object.fromEntries(numericScores) as Record<string, number>,
                    passed,
                    strengths: e.strengths,
                    improvements: e.improvements,
                    overall: e.overall,
                  }}
                  trigger={
                    <button className="text-[11px] text-muted-foreground underline hover:text-foreground">
                      แก้ไข
                    </button>
                  }
                />
              </div>
              {e.strengths && (
                <p className="mt-2 text-sm text-muted-foreground">
                  <strong className="text-emerald-600 dark:text-emerald-300">จุดเด่น:</strong> {e.strengths}
                </p>
              )}
              {e.improvements && (
                <p className="mt-1 text-sm text-muted-foreground">
                  <strong className="text-amber-600 dark:text-amber-300">ควรปรับปรุง:</strong> {e.improvements}
                </p>
              )}
              {e.overall && (
                <p className="mt-1 text-sm text-muted-foreground">
                  <strong className="text-muted-foreground">โดยรวม:</strong> {e.overall}
                </p>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
