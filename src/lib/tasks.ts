import { prisma } from "@/lib/prisma";
import { startOfDay, endOfDay } from "date-fns";
import type { Task } from "@prisma/client";

const priorityWeight: Record<string, number> = {
  URGENT: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const statusWeight: Record<string, number> = {
  IN_PROGRESS: 0, // top — already working on it
  TODO: 1,
  BLOCKED: 2,
  DONE: 3, // bottom
  CANCELLED: 4,
};

/**
 * Smart ordering: what should you see first?
 * 1. In-progress tasks (already started)
 * 2. Overdue + urgent
 * 3. Due today, by priority
 * 4. Future tasks, by priority + due date
 * 5. Done/cancelled at the bottom
 */
export function sortSmart<T extends Task>(tasks: T[]): T[] {
  const now = Date.now();
  const startToday = new Date(new Date().toDateString()).getTime();
  const endToday = startToday + 86400000;

  return [...tasks].sort((a, b) => {
    // 1. Status bucket (in-progress first, done last)
    const sw = statusWeight[a.status] - statusWeight[b.status];
    if (sw !== 0) return sw;

    // 2. Overdue first (within non-done)
    const aOverdue = a.dueDate && a.dueDate.getTime() < now && a.status !== "DONE" ? 1 : 0;
    const bOverdue = b.dueDate && b.dueDate.getTime() < now && b.status !== "DONE" ? 1 : 0;
    if (aOverdue !== bOverdue) return bOverdue - aOverdue;

    // 3. Due today
    const aToday = a.dueDate && a.dueDate.getTime() >= startToday && a.dueDate.getTime() < endToday ? 1 : 0;
    const bToday = b.dueDate && b.dueDate.getTime() >= startToday && b.dueDate.getTime() < endToday ? 1 : 0;
    if (aToday !== bToday) return bToday - aToday;

    // 4. Priority (higher first)
    const pw = priorityWeight[b.priority] - priorityWeight[a.priority];
    if (pw !== 0) return pw;

    // 5. Due date (sooner first, null last)
    if (a.dueDate && b.dueDate) return a.dueDate.getTime() - b.dueDate.getTime();
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;

    // 6. Newest created first
    return b.createdAt.getTime() - a.createdAt.getTime();
  });
}

// A task is "mine" if I'm the primary assignee OR one of the co-assignees.
export const myTasksWhere = (userId: string) => ({
  OR: [{ assigneeId: userId }, { assignees: { some: { id: userId } } }],
});

// ผู้รับผิดชอบงาน = primary assignee หรือ co-assignee — ใช้ตัดสิน "การ์ดของตัวเอง"
// (เดิมหลายจุดเช็คแค่ primary assigneeId ทำให้ co-assignee ดู/ย้ายการ์ดตัวเองไม่ได้)
export function isTaskAssignee(
  task: { assigneeId?: string | null; assignees?: { id: string }[] | null },
  userId: string,
): boolean {
  if (task.assigneeId && task.assigneeId === userId) return true;
  return (task.assignees ?? []).some((a) => a.id === userId);
}

export async function getTodayTasks(userId: string) {
  const now = new Date();
  const tasks = await prisma.task.findMany({
    where: {
      ...myTasksWhere(userId),
      status: { notIn: ["DONE", "CANCELLED"] },
      AND: [{ OR: [{ dueDate: { lte: endOfDay(now) } }, { dueDate: null }] }], // today & overdue, or no deadline
    },
    include: { _count: { select: { attachments: true, comments: true } }, project: { select: { slug: true } } },
  });
  return sortSmart(tasks);
}

export async function getMyStats(userId: string) {
  const mine = myTasksWhere(userId);
  const [total, done, inProgress, overdue] = await Promise.all([
    prisma.task.count({ where: { ...mine } }),
    prisma.task.count({ where: { ...mine, status: "DONE" } }),
    prisma.task.count({ where: { ...mine, status: "IN_PROGRESS" } }),
    prisma.task.count({
      where: {
        ...mine,
        status: { notIn: ["DONE", "CANCELLED"] },
        dueDate: { lt: new Date() },
      },
    }),
  ]);
  return { total, done, inProgress, overdue };
}
