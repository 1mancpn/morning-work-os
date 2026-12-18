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

const schema = z.object({
  name: z.string().min(1).max(120),
  date: z.string().min(1),
  endDate: z.string().optional().nullable(),
  emoji: z.string().max(8).optional().nullable(),
  description: z.string().max(500).optional().nullable(),
});

export async function createHoliday(input: unknown) {
  const admin = await requireAdmin();
  const data = schema.parse(input);
  const h = await prisma.companyHoliday.create({
    data: {
      name: data.name,
      date: new Date(data.date),
      endDate: data.endDate ? new Date(data.endDate) : null,
      emoji: data.emoji || "🎉",
      description: data.description || null,
      createdBy: admin.id,
    },
  });
  revalidatePath("/calendar");
  revalidatePath("/admin/holidays");
  return h;
}

export async function deleteHoliday(id: string) {
  await requireAdmin();
  await prisma.companyHoliday.delete({ where: { id } });
  revalidatePath("/calendar");
  revalidatePath("/admin/holidays");
}
