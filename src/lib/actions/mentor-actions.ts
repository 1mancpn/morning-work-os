"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { actionSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { internPrisma } from "@/lib/intern-prisma";
import { linePush } from "@/lib/integrations/line";
import { resolveInternUserId } from "@/lib/internship/user-resolver";

async function requireMentorOrAdmin(internshipId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (["CEO", "ADMIN"].includes(session.user.role)) return session.user;
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true } });
  const internship = await internPrisma.internship.findUnique({
    where: { id: internshipId },
    select: { mentorEmail: true },
  });
  if (!internship || internship.mentorEmail !== me?.email) {
    throw new Error("Forbidden — คุณไม่ใช่พี่เลี้ยงของนักศึกษาคนนี้");
  }
  return session.user;
}

export async function approveLogbook(internshipId: string, entryId: string, note?: string | null) {
  const user = await requireMentorOrAdmin(internshipId);
  await internPrisma.logbookEntry.update({
    where: { id: entryId },
    data: {
      status: "APPROVED",
      reviewerId: user.id,
      reviewNote: note ?? null,
      reviewedAt: new Date(),
    },
  });
  revalidatePath(`/mentor/interns/${internshipId}`);
  revalidatePath(`/mentor/logbook`);
  revalidatePath(`/internship/${internshipId}`);
  revalidatePath(`/internship/logbook`);
}

export async function rejectLogbook(internshipId: string, entryId: string, reason: string) {
  if (!reason.trim()) throw new Error("กรุณาระบุเหตุผล");
  const user = await requireMentorOrAdmin(internshipId);
  await internPrisma.logbookEntry.update({
    where: { id: entryId },
    data: {
      status: "REJECTED",
      reviewerId: user.id,
      reviewNote: reason.trim(),
      reviewedAt: new Date(),
    },
  });
  revalidatePath(`/mentor/interns/${internshipId}`);
  revalidatePath(`/mentor/logbook`);
}

const commentSchema = z.object({
  entryId: z.string(),
  internshipId: z.string(),
  body: z.string().min(1).max(1000),
});

export async function addLogbookComment(input: unknown) {
  const data = commentSchema.parse(input);
  const user = await requireMentorOrAdmin(data.internshipId);
  const authorId = await resolveInternUserId(user.id);
  await internPrisma.logbookComment.create({
    data: {
      logbookId: data.entryId,
      authorId,
      body: data.body.trim(),
    },
  });
  revalidatePath(`/mentor/interns/${data.internshipId}`);
}

const eventSchema = z.object({
  internshipId: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional().nullable(),
  location: z.string().max(200).optional().nullable(),
  start: z.string(),
  end: z.string(),
  allDay: z.boolean().default(false),
  notifyLine: z.boolean().default(true),
});

export async function createInternEvent(input: unknown) {
  const data = eventSchema.parse(input);
  const user = await requireMentorOrAdmin(data.internshipId);

  const internship = await internPrisma.internship.findUnique({
    where: { id: data.internshipId },
    include: { intern: { select: { id: true, name: true, lineUserId: true } } },
  });
  if (!internship) throw new Error("ไม่พบ internship");

  const event = await internPrisma.calendarEvent.create({
    data: {
      userId: internship.intern.id,
      title: data.title.trim(),
      description: data.description?.trim() || null,
      location: data.location?.trim() || null,
      start: new Date(data.start),
      end: new Date(data.end),
      allDay: data.allDay,
      color: "#60a5fa",
    },
  });

  // LINE notify intern
  if (data.notifyLine && internship.intern.lineUserId) {
    try {
      const startStr = new Date(data.start).toLocaleString("th-TH", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Bangkok",
      });
      await linePush(
        internship.intern.lineUserId,
        `📅 พี่เลี้ยงนัดประชุม\n\n${data.title}\n🗓️ ${startStr}${data.location ? `\n📍 ${data.location}` : ""}${data.description ? `\n\n${data.description}` : ""}\n\nจาก ${user.name ?? "พี่เลี้ยง"}`,
      );
    } catch (e) {
      console.error("line notify intern failed:", e);
    }
  }

  revalidatePath(`/mentor/interns/${data.internshipId}`);
  return event;
}

export async function deleteInternEvent(internshipId: string, eventId: string) {
  await requireMentorOrAdmin(internshipId);
  await internPrisma.calendarEvent.delete({ where: { id: eventId } });
  revalidatePath(`/mentor/interns/${internshipId}`);
}
