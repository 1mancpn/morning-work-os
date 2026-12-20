"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

const schema = z.object({
  userId: z.string().nullable(),
  onTimeRate: z.number().int().min(0).max(100),
  cycleHours: z.number().int().min(1).max(720),
  throughputWeekly: z.number().int().min(0).max(100),
  goalsHitRate: z.number().int().min(0).max(100),
  checkinStreak: z.number().int().min(0).max(7),
  attendanceRate: z.number().int().min(0).max(100),
});

export async function saveKpiTarget(input: unknown) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");

  const data = schema.parse(input);

  if (data.userId) {
    await prisma.kpiTarget.upsert({
      where: { userId: data.userId },
      create: data,
      update: data,
    });
  } else {
    const existing = await prisma.kpiTarget.findFirst({ where: { userId: null } });
    if (existing) {
      await prisma.kpiTarget.update({ where: { id: existing.id }, data });
    } else {
      await prisma.kpiTarget.create({ data });
    }
  }

  revalidatePath(`/me`);
  revalidatePath(`/admin/workspace`);
  if (data.userId) revalidatePath(`/ceo/people/${data.userId}`);
}

export async function resetKpiTarget(userId: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");

  await prisma.kpiTarget.deleteMany({ where: { userId } });
  revalidatePath(`/ceo/people/${userId}`);
}
