"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { internPrisma as prisma } from "@/lib/intern-prisma";
import { actionSession } from "@/lib/auth-guard";
import { linePush } from "@/lib/integrations/line";
import { resolveInternUserId } from "@/lib/internship/user-resolver";
import { descToText } from "@/lib/tasks/desc-text";

import { HR_EMAILS } from "@/lib/site-config";

const createSchema = z.object({
  logbookId: z.string(),
  body: z.string().min(1).max(2000),
});

export async function createLogbookComment(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = createSchema.parse(input);

  const log = await prisma.logbookEntry.findUnique({
    where: { id: data.logbookId },
    include: { internship: { include: { intern: true } } },
  });
  if (!log) throw new Error("Logbook not found");

  const isAdmin = ["CEO", "ADMIN"].includes(session.user.role);
  if (!isAdmin) throw new Error("Forbidden");

  // Resolve Morning admin → intern_app user id for FK
  const authorId = await resolveInternUserId(session.user.id);

  const comment = await prisma.logbookComment.create({
    data: {
      logbookId: data.logbookId,
      authorId,
      body: data.body,
    },
  });

  // body may contain image/file HTML — strip for plain-text notifications.
  const bodyText = descToText(data.body);

  // LINE notify intern
  if (log.internship.intern.lineUserId) {
    try {
      await linePush(
        log.internship.intern.lineUserId,
        `💬 ${session.user.name ?? "Admin"} ฝากข้อความใน logbook ${log.date.toLocaleDateString("th-TH")}\n\n"${bodyText.slice(0, 200)}"`,
      );
    } catch (e) {
      console.error("[logbook-comment] LINE push failed:", e);
    }
  }

  // In-app notification
  await prisma.notification.create({
    data: {
      userId: log.internship.internId,
      channel: "IN_APP",
      status: "PENDING",
      subject: "ความคิดเห็นใหม่ใน Logbook",
      body: `${session.user.name ?? "Admin"}: ${bodyText.slice(0, 100)}`,
      payload: { type: "logbook_comment", logbookId: data.logbookId },
    },
  });

  revalidatePath(`/internship/interns/${log.internship.internId}`);
  return comment;
}

export async function deleteLogbookComment(id: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const c = await prisma.logbookComment.findUnique({
    where: { id },
    include: { logbook: { include: { internship: true } } },
  });
  if (!c) throw new Error("Not found");
  const isAdmin = ["CEO", "ADMIN"].includes(session.user.role);
  const isHr = session.user.email != null && HR_EMAILS.has(session.user.email.toLowerCase());
  if (!isAdmin && !isHr) {
    throw new Error("Forbidden");
  }
  await prisma.logbookComment.delete({ where: { id } });
  revalidatePath(`/internship/interns/${c.logbook.internship.internId}`);
}
