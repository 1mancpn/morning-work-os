"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { linePush } from "@/lib/integrations/line";
import { descToText } from "@/lib/tasks/desc-text";
import { APP_HOST } from "@/lib/site-config";

const schema = z.object({
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(10000),
  pinned: z.boolean().default(false),
  expiresAt: z.string().optional().nullable(),
  notifyLine: z.boolean().default(true),
});

export async function createAnnouncement(input: unknown) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const data = schema.parse(input);
  // body may be rich HTML — strip tags for the plain-text notification channels.
  const bodyText = descToText(data.body);

  const ann = await prisma.announcement.create({
    data: {
      authorId: session.user.id,
      title: data.title,
      body: data.body,
      pinned: data.pinned,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    },
  });

  // In-app notification for everyone
  const users = await prisma.user.findMany({
    where: { active: true, status: "APPROVED" },
    select: { id: true, lineUserId: true },
  });

  await prisma.notification.createMany({
    data: users.map((u) => ({
      userId: u.id,
      channel: "IN_APP" as const,
      status: "PENDING" as const,
      subject: `📢 ${data.title}`,
      body: bodyText.slice(0, 300),
      payload: { announcementId: ann.id },
    })),
  });

  if (data.notifyLine) {
    for (const u of users) {
      if (!u.lineUserId) continue;
      try {
        await linePush(
          u.lineUserId,
          `📢 ประกาศจากบริษัท\n\n${data.title}\n\n${bodyText.slice(0, 500)}${bodyText.length > 500 ? "..." : ""}\n\n→ ${APP_HOST}/company`,
        );
      } catch {}
    }
  }

  revalidatePath("/company");
  revalidatePath("/dashboard");
  return ann;
}

export async function deleteAnnouncement(id: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  await prisma.announcement.delete({ where: { id } });
  revalidatePath("/company");
  revalidatePath("/dashboard");
}

export async function markAnnouncementRead(announcementId: string) {
  const session = await actionSession();
  if (!session?.user) return;
  await prisma.announcementRead.upsert({
    where: { userId_announcementId: { userId: session.user.id, announcementId } },
    create: { userId: session.user.id, announcementId },
    update: {},
  });
  revalidatePath("/company");
}
