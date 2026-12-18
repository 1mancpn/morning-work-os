"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { linePush } from "@/lib/integrations/line";
import { APP_HOST } from "@/lib/site-config";

const schema = z.object({
  toUserId: z.string().min(1),
  message: z.string().min(1).max(500),
  emoji: z.string().max(8).optional().nullable(),
});

export async function sendKudos(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = schema.parse(input);
  if (data.toUserId === session.user.id) throw new Error("ส่งให้ตัวเองไม่ได้");

  const recipient = await prisma.user.findUnique({
    where: { id: data.toUserId },
    select: { name: true, lineUserId: true },
  });
  if (!recipient) throw new Error("ไม่พบผู้รับ");

  const kudos = await prisma.kudos.create({
    data: {
      fromUserId: session.user.id,
      toUserId: data.toUserId,
      message: data.message,
      emoji: data.emoji || "🎉",
    },
  });

  await prisma.notification.create({
    data: {
      userId: data.toUserId,
      channel: "IN_APP",
      status: "PENDING",
      subject: `${kudos.emoji} ${session.user.name ?? "เพื่อนร่วมงาน"} ชื่นชมคุณ`,
      body: data.message,
      payload: { kudosId: kudos.id, fromUserId: session.user.id },
    },
  });

  if (recipient.lineUserId) {
    try {
      await linePush(
        recipient.lineUserId,
        `${kudos.emoji} ${session.user.name ?? "เพื่อนร่วมงาน"} ชื่นชมคุณ!\n\n"${data.message}"\n\n→ ${APP_HOST}/me`,
      );
    } catch {}
  }

  revalidatePath(`/me`);
  revalidatePath(`/ceo/people/${data.toUserId}`);
  revalidatePath(`/kudos`);

  return kudos;
}

export async function getKudosForUser(userId: string, limit = 10) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const kudos = await prisma.kudos.findMany({
    where: { toUserId: userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  const fromIds = kudos.map((k) => k.fromUserId);
  const senders = await prisma.user.findMany({
    where: { id: { in: fromIds } },
    select: { id: true, name: true, image: true },
  });
  const senderMap = new Map(senders.map((s) => [s.id, s]));
  return kudos.map((k) => ({
    ...k,
    sender: senderMap.get(k.fromUserId) ?? null,
  }));
}

export async function getKudosSentByUser(userId: string, limit = 10) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const kudos = await prisma.kudos.findMany({
    where: { fromUserId: userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  const toIds = kudos.map((k) => k.toUserId);
  const recipients = await prisma.user.findMany({
    where: { id: { in: toIds } },
    select: { id: true, name: true, image: true },
  });
  const map = new Map(recipients.map((r) => [r.id, r]));
  return kudos.map((k) => ({
    ...k,
    recipient: map.get(k.toUserId) ?? null,
  }));
}
