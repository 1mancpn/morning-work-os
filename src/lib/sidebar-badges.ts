import { prisma } from "@/lib/prisma";
import { startOfDay, startOfWeek } from "date-fns";
import type { Role } from "@prisma/client";
import { getMentorInternshipIds } from "@/lib/internship/mentor";
import { internPrisma } from "@/lib/intern-prisma";

export type SidebarBadges = {
  tasksOverdue: number;
  checkinMissing: number; // 1 if missing morning today (before 14:00)
  weeklyReportMissing: number; // 1 if no WeeklyReport for current week
  approvalsPending: number;
  checkinsMissingTeam: number;
  mentorLogbookPending: number;
  internshipApprovalsPending: number;
  internshipLeavesPending: number;
  internshipLogbookPending: number;
  isMentor: boolean;
};

export async function getSidebarBadges(userId: string, role: Role): Promise<SidebarBadges> {
  const todayStart = startOfDay(new Date());
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Bangkok",
    }).format(new Date()),
  );

  const me = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });

  // Match the weekStart format used by saveWeeklyReport / weekly-report page
  // (DATE-only Monday of the current ISO week).
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekStartDate = new Date(weekStart.toISOString().slice(0, 10));

  const [tasksOverdue, myMorningCheckin, myWeeklyReport] = await Promise.all([
    prisma.task.count({
      where: {
        assigneeId: userId,
        status: { notIn: ["DONE", "CANCELLED"] },
        dueDate: { lt: new Date() },
      },
    }),
    prisma.checkIn.findFirst({
      where: { userId, type: "MORNING", createdAt: { gte: todayStart } },
      select: { id: true },
    }),
    prisma.weeklyReport.findUnique({
      where: { userId_weekStart: { userId, weekStart: weekStartDate } },
      select: { id: true },
    }),
  ]);

  // Mentor check
  let mentorLogbookPending = 0;
  let isMentor = false;
  try {
    const mentorIds = await getMentorInternshipIds(me?.email);
    isMentor = mentorIds.length > 0;
    if (isMentor) {
      mentorLogbookPending = await internPrisma.logbookEntry.count({
        where: { internshipId: { in: mentorIds }, status: "SUBMITTED" },
      });
    }
  } catch (e) {
    console.error("mentor check failed:", e);
  }

  const checkinMissing = !myMorningCheckin && hour < 14 ? 1 : 0;
  // Weekly report is mandatory from Friday onward (Fri/Sat/Sun) — only nag in that window.
  const reportDay = new Date().getDay(); // 0=Sun … 5=Fri, 6=Sat (container TZ=Asia/Bangkok)
  const inReportWindow = reportDay === 0 || reportDay >= 5;
  const weeklyReportMissing = !myWeeklyReport && inReportWindow ? 1 : 0;

  let approvalsPending = 0;
  let checkinsMissingTeam = 0;
  let internshipApprovalsPending = 0;
  let internshipLeavesPending = 0;
  let internshipLogbookPending = 0;

  if (["CEO", "ADMIN"].includes(role)) {
    const [
      pending,
      pendingLeaves,
      activeUsers,
      checkedInUsers,
      internApprovals,
      internLeaves,
      internLogbook,
    ] = await Promise.all([
      prisma.user.count({ where: { status: "PENDING", approvalRequestedAt: { not: null } } }),
      prisma.leaveRequest.count({ where: { status: "PENDING" } }),
      prisma.user.count({ where: { active: true, status: "APPROVED" } }),
      prisma.user.count({
        where: {
          active: true,
          status: "APPROVED",
          checkIns: { some: { createdAt: { gte: todayStart } } },
        },
      }),
      internPrisma.user.count({
        where: { role: "INTERN", status: "PENDING", approvalRequestedAt: { not: null } },
      }),
      internPrisma.leaveRequest.count({
        where: { status: "PENDING", user: { role: "INTERN" } },
      }),
      internPrisma.logbookEntry.count({ where: { status: "SUBMITTED" } }),
    ]);
    approvalsPending = pending + pendingLeaves;
    checkinsMissingTeam = Math.max(0, activeUsers - checkedInUsers);
    internshipApprovalsPending = internApprovals;
    internshipLeavesPending = internLeaves;
    internshipLogbookPending = internLogbook;
  }

  return {
    tasksOverdue,
    checkinMissing,
    weeklyReportMissing,
    approvalsPending,
    checkinsMissingTeam,
    mentorLogbookPending,
    internshipApprovalsPending,
    internshipLeavesPending,
    internshipLogbookPending,
    isMentor,
  };
}
