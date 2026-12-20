"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { CompanyGoalStatus, GoalScope } from "@prisma/client";

const schema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(4000).optional().nullable(),
  scope: z.nativeEnum(GoalScope).default("QUARTERLY"),
  status: z.nativeEnum(CompanyGoalStatus).default("ACTIVE"),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  ownerId: z.string().nullable().optional(),
  periodStart: z.string(),
  periodEnd: z.string(),
});

export async function createCompanyGoal(input: unknown) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const data = schema.parse(input);

  const goal = await prisma.companyGoal.create({
    data: {
      title: data.title,
      description: data.description || null,
      scope: data.scope,
      status: data.status,
      progress: data.progress,
      ownerId: data.ownerId || null,
      periodStart: new Date(data.periodStart),
      periodEnd: new Date(data.periodEnd),
    },
  });
  revalidatePath("/company");
  return goal;
}

export async function updateCompanyGoal(id: string, input: Partial<z.infer<typeof schema>>) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");

  const current = await prisma.companyGoal.findUnique({ where: { id } });
  if (!current) throw new Error("Not found");

  await prisma.companyGoal.update({
    where: { id },
    data: {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.description !== undefined && { description: input.description || null }),
      ...(input.status !== undefined && { status: input.status }),
      ...(input.progress !== undefined && { progress: input.progress }),
      ...(input.ownerId !== undefined && { ownerId: input.ownerId || null }),
    },
  });
  revalidatePath("/company");
}

export async function deleteCompanyGoal(id: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  await prisma.companyGoal.delete({ where: { id } });
  revalidatePath("/company");
}
