"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { linePush } from "@/lib/integrations/line";
import { descToText } from "@/lib/tasks/desc-text";
import { APP_URL } from "@/lib/site-config";

import { HR_EMAILS } from "@/lib/site-config";

const createSchema = z.object({
  goalId: z.string().min(1),
  body: z.string().min(1).max(2000),
});

const updateSchema = z.object({
  commentId: z.string().min(1),
  body: z.string().min(1).max(2000),
});

export async function createGoalComment(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const { goalId, body } = createSchema.parse(input);

  const goal = await prisma.goal.findUnique({
    where: { id: goalId },
    select: {
      id: true,
      userId: true,
      title: true,
      user: { select: { id: true, lineUserId: true } },
    },
  });
  if (!goal) throw new Error("ไม่พบเป้าหมาย");

  // Goal owner + admin/manager can comment
  const isOwner = goal.userId === session.user.id;
  const isMgr = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);
  if (!isOwner && !isMgr) throw new Error("ไม่มีสิทธิ์คอมเมนต์");

  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true },
  });
  const trimmed = body.trim();

  await prisma.goalComment.create({
    data: {
      goalId,
      authorId: session.user.id,
      body: trimmed,
    },
  });

  // Notify the goal owner — but not if they're the one commenting on their own goal
  if (!isOwner) {
    const authorLabel = me?.name ?? me?.email ?? "Someone";
    const plain = descToText(trimmed); // body may contain image/file HTML
    const snippet = plain.slice(0, 160);
    const url = `${APP_URL}/dashboard`;

    await prisma.notification.create({
      data: {
        userId: goal.userId,
        channel: goal.user.lineUserId ? "LINE" : "IN_APP",
        status: "PENDING",
        subject: "มีความคิดเห็นใหม่ในเป้าหมายของคุณ",
        body: `${authorLabel}: ${snippet}`,
        payload: { type: "goal_comment", goalId: goal.id, goalTitle: goal.title },
      },
    });

    if (goal.user.lineUserId) {
      try {
        await linePush(
          goal.user.lineUserId,
          `💬 ${authorLabel} แสดงความคิดเห็นในเป้าหมายของคุณ\n\n` +
            `"${goal.title}"\n` +
            `${snippet}${plain.length > 160 ? "..." : ""}\n\n${url}`,
        );
      } catch (e) {
        console.error("LINE notify goal comment fail:", e);
      }
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard");
  revalidatePath(`/ceo/people/${goal.userId}`);
  revalidatePath(`/me`);
}

export async function updateGoalComment(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const { commentId, body } = updateSchema.parse(input);

  const c = await prisma.goalComment.findUnique({
    where: { id: commentId },
    select: { authorId: true, goal: { select: { userId: true } } },
  });
  if (!c) throw new Error("ไม่พบความคิดเห็น");
  if (c.authorId !== session.user.id) throw new Error("แก้ไขได้เฉพาะของตัวเอง");

  await prisma.goalComment.update({
    where: { id: commentId },
    data: { body: body.trim() },
  });

  revalidatePath("/dashboard");
}

export async function deleteGoalComment(commentId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");

  const c = await prisma.goalComment.findUnique({
    where: { id: commentId },
    select: { authorId: true },
  });
  if (!c) throw new Error("ไม่พบความคิดเห็น");
  const isAuthor = c.authorId === session.user.id;
  const isAdmin = ["CEO", "ADMIN"].includes(session.user.role);
  const isHr = session.user.email != null && HR_EMAILS.has(session.user.email.toLowerCase());
  if (!isAuthor && !isAdmin && !isHr) throw new Error("ลบได้เฉพาะของตัวเอง");

  await prisma.goalComment.delete({ where: { id: commentId } });
  revalidatePath("/dashboard");
}
