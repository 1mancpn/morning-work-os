"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { startOfWeek } from "date-fns";

const reportSchema = z.object({
  weekStart: z.string().optional(),
  highlights: z.string().min(1).max(4000),
  blockers: z.string().max(2000).optional().nullable(),
  nextWeek: z.string().max(2000).optional().nullable(),
});

export async function saveWeeklyReport(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = reportSchema.parse(input);

  const weekStart = data.weekStart
    ? new Date(data.weekStart)
    : startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekStartDate = new Date(weekStart.toISOString().slice(0, 10));

  const report = await prisma.weeklyReport.upsert({
    where: { userId_weekStart: { userId: session.user.id, weekStart: weekStartDate } },
    create: {
      userId: session.user.id,
      weekStart: weekStartDate,
      highlights: data.highlights,
      blockers: data.blockers || null,
      nextWeek: data.nextWeek || null,
      status: "SUBMITTED",
    },
    update: {
      highlights: data.highlights,
      blockers: data.blockers || null,
      nextWeek: data.nextWeek || null,
      status: "SUBMITTED",
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard");
  // Layout computes sidebar badges (incl. weeklyReportMissing) — refresh it.
  revalidatePath("/", "layout");
  return report;
}

export async function approveWeeklyReport(id: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN", "MANAGER"].includes(session.user.role)) throw new Error("Forbidden");
  await prisma.weeklyReport.update({
    where: { id },
    data: { status: "APPROVED", approvedBy: session.user.id, approvedAt: new Date() },
  });
  revalidatePath("/dashboard");
}
