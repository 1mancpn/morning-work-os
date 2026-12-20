"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { internPrisma as prisma } from "@/lib/intern-prisma";
import { prisma as morningPrisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { resolveInternUserId } from "@/lib/internship/user-resolver";
import { linePush } from "@/lib/integrations/line";
import { APP_URL } from "@/lib/site-config";

const phoneRegex = /^0[0-9]{9}$/;

const updateSchema = z.object({
  internshipId: z.string(),
  mentorName: z.string().max(120).optional().nullable(),
  mentorEmail: z.string().email().or(z.literal("")).optional().nullable(),
  mentorPhone: z
    .string()
    .regex(phoneRegex)
    .or(z.literal(""))
    .optional()
    .nullable(),
});

export async function assignMentor(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const data = updateSchema.parse(input);

  const before = await prisma.internship.findUnique({
    where: { id: data.internshipId },
    select: { mentorEmail: true },
  });

  const i = await prisma.internship.update({
    where: { id: data.internshipId },
    data: {
      mentorName: data.mentorName?.trim() || null,
      mentorEmail: data.mentorEmail?.trim() || null,
      mentorPhone: data.mentorPhone?.trim() || null,
    },
    include: { intern: true },
  });

  const actorId = await resolveInternUserId(session.user.id);
  await prisma.auditLog.create({
    data: {
      userId: actorId,
      action: "mentor.assign",
      entity: "internship",
      entityId: i.id,
      metadata: { mentorName: data.mentorName },
    },
  });

  // LINE notify mentor when newly assigned (or email changed)
  const newEmail = data.mentorEmail?.trim() || null;
  if (newEmail && newEmail !== before?.mentorEmail) {
    const mentor = await morningPrisma.user.findUnique({
      where: { email: newEmail },
      select: { lineUserId: true },
    });
    if (mentor?.lineUserId) {
      try {
        await linePush(
          mentor.lineUserId,
          `🎓 คุณถูกจับคู่เป็นพี่เลี้ยงคนใหม่\n\n` +
            `นักศึกษา: ${i.intern.name ?? i.intern.email}\n\n` +
            `→ ${APP_URL}/mentor`,
        );
      } catch (e) {
        console.error("LINE notify mentor fail:", e);
      }
    }
  }

  revalidatePath(`/internship/interns/${i.internId}`);
  revalidatePath("/mentor");
  return i;
}

export async function listMentorCandidates() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");

  const users = await morningPrisma.user.findMany({
    where: { active: true, status: "APPROVED" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      image: true,
      position: true,
      department: true,
    },
    orderBy: { name: "asc" },
  });

  return users.map((u) => ({
    id: u.id,
    name: u.name ?? u.email,
    email: u.email,
    phone: u.phone ?? "",
    image: u.image,
    position: u.position,
    department: u.department,
  }));
}
