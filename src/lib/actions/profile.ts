"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

const profileSchema = z.object({
  name: z.string().min(1).max(100).optional().nullable(),
  position: z.string().max(80).optional().nullable(),
  department: z.string().max(80).optional().nullable(),
  phone: z.string().regex(/^\d{9,15}$/, "เบอร์โทรต้องเป็นตัวเลข 9-15 หลัก").optional().nullable().or(z.literal("")),
  bio: z.string().max(500).optional().nullable(),
  birthday: z.string().optional().nullable(),
});

export async function updateProfile(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");

  const data = profileSchema.parse(input);

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      ...(data.name !== undefined && { name: data.name || null }),
      ...(data.position !== undefined && { position: data.position || null }),
      ...(data.department !== undefined && { department: data.department || null }),
      ...(data.phone !== undefined && { phone: data.phone || null }),
      ...(data.bio !== undefined && { bio: data.bio || null }),
      ...(data.birthday !== undefined && { birthday: data.birthday ? new Date(data.birthday) : null }),
    },
  });

  await prisma.auditLog.create({
    data: { userId: session.user.id, action: "profile.update", entity: "user", entityId: session.user.id },
  });

  revalidatePath("/settings");
  revalidatePath("/me");
}
