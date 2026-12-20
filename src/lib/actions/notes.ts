"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

const schema = z.object({
  targetUserId: z.string().min(1),
  content: z.string().min(1).max(4000),
  actionItems: z.string().max(2000).optional().nullable(),
  isPrivate: z.boolean().default(false),
});

export async function createNote(input: unknown) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN", "MANAGER"].includes(session.user.role)) {
    throw new Error("Forbidden");
  }
  const data = schema.parse(input);

  const note = await prisma.oneOnOneNote.create({
    data: {
      targetUserId: data.targetUserId,
      authorId: session.user.id,
      content: data.content,
      actionItems: data.actionItems || null,
      isPrivate: data.isPrivate,
    },
  });
  revalidatePath(`/ceo/people/${data.targetUserId}`);
  return note;
}

export async function deleteNote(id: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN", "MANAGER"].includes(session.user.role)) {
    throw new Error("Forbidden");
  }
  const note = await prisma.oneOnOneNote.findUnique({ where: { id } });
  if (!note) throw new Error("Not found");
  // Only author or admin can delete
  if (note.authorId !== session.user.id && !["CEO", "ADMIN"].includes(session.user.role)) {
    throw new Error("Forbidden");
  }
  await prisma.oneOnOneNote.delete({ where: { id } });
  revalidatePath(`/ceo/people/${note.targetUserId}`);
}
