import { prisma } from "@/lib/prisma";
import { startOfDay, endOfDay, getDay } from "date-fns";

/**
 * Returns true if `date` is a regular working day (Mon–Fri) and not a company holiday.
 * Saturday/Sunday and any CompanyHoliday match → false.
 */
export async function isWorkingDay(date: Date = new Date()): Promise<boolean> {
  const dow = getDay(date);
  if (dow === 0 || dow === 6) return false;
  const dayStart = startOfDay(date);
  const dayEnd = endOfDay(date);
  const holiday = await prisma.companyHoliday.findFirst({
    where: {
      OR: [
        { date: { gte: dayStart, lte: dayEnd }, endDate: null },
        { date: { lte: dayEnd }, endDate: { gte: dayStart } },
      ],
    },
    select: { id: true },
  });
  return !holiday;
}

/**
 * Returns the set of userIds (from the given pool) who are on approved leave on `date`.
 * For halfDay leave we still consider them on leave the whole day for notification purposes.
 */
export async function usersOnLeave(
  userIds: string[],
  date: Date = new Date(),
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const dayStart = startOfDay(date);
  const dayEnd = endOfDay(date);
  const leaves = await prisma.leaveRequest.findMany({
    where: {
      userId: { in: userIds },
      status: "APPROVED",
      startDate: { lte: dayEnd },
      endDate: { gte: dayStart },
    },
    select: { userId: true },
  });
  return new Set(leaves.map((l) => l.userId));
}

/**
 * Filter `users` down to those who can be notified today:
 *   - active === true
 *   - lineUserId is set
 *   - not on approved leave today
 * If today is a non-working day, returns [] (caller should also short-circuit before any DB work).
 */
export async function filterNotifiableUsers<
  T extends { id: string; active: boolean; lineUserId: string | null },
>(users: T[], date: Date = new Date()): Promise<T[]> {
  if (!(await isWorkingDay(date))) return [];
  const candidates = users.filter((u) => u.active && u.lineUserId);
  const onLeave = await usersOnLeave(
    candidates.map((u) => u.id),
    date,
  );
  return candidates.filter((u) => !onLeave.has(u.id));
}
