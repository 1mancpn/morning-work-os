"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { GoalScope } from "@prisma/client";
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfQuarter, endOfQuarter } from "date-fns";

function getPeriod(scope: GoalScope, anchor = new Date()) {
  switch (scope) {
    case "WEEKLY":
      return { start: startOfWeek(anchor, { weekStartsOn: 1 }), end: endOfWeek(anchor, { weekStartsOn: 1 }) };
    case "MONTHLY":
      return { start: startOfMonth(anchor), end: endOfMonth(anchor) };
    case "QUARTERLY":
      return { start: startOfQuarter(anchor), end: endOfQuarter(anchor) };
  }
}

const createSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional().nullable(),
  scope: z.nativeEnum(GoalScope).default("WEEKLY"),
});

export async function createGoal(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = createSchema.parse(input);
  const period = getPeriod(data.scope);

  const goal = await prisma.goal.create({
    data: {
      userId: session.user.id,
      title: data.title,
      description: data.description,
      scope: data.scope,
      periodStart: period.start,
      periodEnd: period.end,
    },
  });

  await prisma.auditLog.create({
    data: { userId: session.user.id, action: "goal.create", entity: "goal", entityId: goal.id, metadata: { title: goal.title, scope: data.scope } },
  });

  revalidatePath("/dashboard");
  return goal;
}

export async function updateGoalProgress(goalId: string, progress: number) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const g = await prisma.goal.findUnique({ where: { id: goalId } });
  if (!g || g.userId !== session.user.id) throw new Error("Not found");

  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const achieved = clamped === 100;

  await prisma.goal.update({
    where: { id: goalId },
    data: {
      progress: clamped,
      status: achieved ? "ACHIEVED" : "ACTIVE",
      achievedAt: achieved ? new Date() : null,
    },
  });

  await prisma.auditLog.create({
    data: { userId: session.user.id, action: "goal.progress", entity: "goal", entityId: goalId, metadata: { progress: clamped } },
  });

  revalidatePath("/dashboard");
}

export async function deleteGoal(goalId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const g = await prisma.goal.findUnique({ where: { id: goalId } });
  if (!g || g.userId !== session.user.id) throw new Error("Not found");

  await prisma.goal.delete({ where: { id: goalId } });
  await prisma.auditLog.create({
    data: { userId: session.user.id, action: "goal.delete", entity: "goal", entityId: goalId },
  });
  revalidatePath("/dashboard");
}

const goalCommentsInclude = {
  comments: {
    orderBy: { createdAt: "asc" as const },
    include: {
      author: { select: { id: true, name: true, image: true } },
    },
  },
};

function serializeGoals<T extends { comments: Array<{ id: string; authorId: string; body: string; createdAt: Date; updatedAt: Date; author: { id: string; name: string | null; image: string | null } | null }> }>(goals: T[]) {
  return goals.map((g) => ({
    ...g,
    comments: g.comments.map((c) => ({
      id: c.id,
      authorId: c.authorId,
      authorName: c.author?.name ?? null,
      authorImage: c.author?.image ?? null,
      body: c.body,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
  }));
}

// These are exported Server Actions, so `userId` comes from the client and is
// untrusted: you may read your own goals; reading someone else's needs CEO/ADMIN.
async function goalReadUserId(userId?: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!userId || userId === session.user.id) return session.user.id;
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  return userId;
}

export async function getMyWeeklyGoals(userId?: string) {
  const uid = await goalReadUserId(userId);
  const period = getPeriod("WEEKLY");
  const goals = await prisma.goal.findMany({
    where: { userId: uid, scope: "WEEKLY", periodStart: period.start },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    include: goalCommentsInclude,
  });
  return serializeGoals(goals);
}

// Past goals for a scope (periods before the current one), newest first — for the "ดูย้อนหลัง" modal.
export async function getMyGoalHistory(scope: GoalScope, userId?: string) {
  const uid = await goalReadUserId(userId);
  const curStart = getPeriod(scope)?.start ?? new Date();
  const rows = await prisma.goal.findMany({
    where: { userId: uid, scope, periodStart: { lt: curStart } },
    orderBy: [{ periodStart: "desc" }],
    take: 100,
    select: { id: true, title: true, status: true, progress: true, periodStart: true, periodEnd: true },
  });
  return rows.map((g) => ({ id: g.id, title: g.title, status: g.status, progress: g.progress, periodStart: g.periodStart.toISOString(), periodEnd: g.periodEnd.toISOString() }));
}

export async function getMyMonthlyGoals(userId?: string) {
  const uid = await goalReadUserId(userId);
  const period = getPeriod("MONTHLY");
  const goals = await prisma.goal.findMany({
    where: { userId: uid, scope: "MONTHLY", periodStart: period.start },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    include: goalCommentsInclude,
  });
  return serializeGoals(goals);
}
