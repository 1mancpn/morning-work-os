"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

async function requireAdmin() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  return session.user;
}

const schema = z.object({ name: z.string().min(1).max(80) });

export async function createPosition(input: unknown) {
  await requireAdmin();
  const data = schema.parse(input);
  const last = await prisma.position.findFirst({ orderBy: { order: "desc" } });
  const item = await prisma.position.create({ data: { name: data.name, order: (last?.order ?? 0) + 10 } });
  revalidatePath("/admin/options");
  revalidatePath("/onboarding");
  return item;
}

export async function togglePosition(id: string, active: boolean) {
  await requireAdmin();
  await prisma.position.update({ where: { id }, data: { active } });
  revalidatePath("/admin/options");
}

export async function deletePosition(id: string) {
  await requireAdmin();
  await prisma.position.delete({ where: { id } });
  revalidatePath("/admin/options");
}

export async function createDepartment(input: unknown) {
  await requireAdmin();
  const data = schema.parse(input);
  const last = await prisma.department.findFirst({ orderBy: { order: "desc" } });
  const item = await prisma.department.create({ data: { name: data.name, order: (last?.order ?? 0) + 10 } });
  revalidatePath("/admin/options");
  revalidatePath("/onboarding");
  return item;
}

export async function toggleDepartment(id: string, active: boolean) {
  await requireAdmin();
  await prisma.department.update({ where: { id }, data: { active } });
  revalidatePath("/admin/options");
}

export async function deleteDepartment(id: string) {
  await requireAdmin();
  await prisma.department.delete({ where: { id } });
  revalidatePath("/admin/options");
}
