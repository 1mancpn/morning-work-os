"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { internPrisma as prisma } from "@/lib/intern-prisma";
import { actionSession } from "@/lib/auth-guard";

const COLORS = ["emerald", "sky", "violet", "amber", "rose", "cyan"];

async function requireAdmin() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  return session.user;
}

const upsertSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
});

export async function upsertCohort(input: unknown) {
  await requireAdmin();
  const data = upsertSchema.parse(input);
  const payload = {
    name: data.name.trim(),
    description: data.description || null,
    startDate: data.startDate ? new Date(data.startDate) : null,
    endDate: data.endDate ? new Date(data.endDate) : null,
    color: data.color || COLORS[Math.floor(Math.random() * COLORS.length)],
  };
  const cohort = data.id
    ? await prisma.internCohort.update({ where: { id: data.id }, data: payload })
    : await prisma.internCohort.create({ data: payload });
  revalidatePath("/internship");
  return cohort;
}

export async function deleteCohort(id: string) {
  await requireAdmin();
  await prisma.internship.updateMany({ where: { cohortId: id }, data: { cohortId: null } });
  await prisma.internCohort.delete({ where: { id } });
  revalidatePath("/internship");
}

const assignSchema = z.object({
  internshipId: z.string(),
  cohortId: z.string().nullable(),
});

export async function assignInternToCohort(input: unknown) {
  await requireAdmin();
  const data = assignSchema.parse(input);
  const i = await prisma.internship.update({
    where: { id: data.internshipId },
    data: { cohortId: data.cohortId },
    select: { internId: true },
  });
  revalidatePath(`/internship/interns/${i.internId}`);
  revalidatePath("/internship");
}
