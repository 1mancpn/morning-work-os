"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { sendMail } from "@/lib/integrations/mail";
import { getProjectAccess } from "@/lib/projects/access";
import { isTaskAssignee } from "@/lib/tasks/tasks";
import { APP_URL } from "@/lib/site-config";

// สมาชิกโปรเจกต์ที่มีสิทธิ์ task.edit ก็คอมเมนต์ได้ (นอกจาก assignee/creator/admin)
async function memberCanComment(projectId: string | null, userId: string, role: string): Promise<boolean> {
  if (!projectId) return false;
  const access = await getProjectAccess(projectId, userId, role);
  return !!access && access.caps.has("task.edit");
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

import { HR_EMAILS } from "@/lib/site-config";

const createSchema = z.object({
  taskId: z.string().min(1),
  body: z.string().min(1).max(4000),
  parentId: z.string().optional().nullable(),
});

const updateSchema = z.object({
  commentId: z.string().min(1),
  body: z.string().min(1).max(4000),
});

export async function createTaskComment(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");

  const { taskId, body, parentId } = createSchema.parse(input);

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { id: true, title: true, assigneeId: true, creatorId: true, projectId: true, assignees: { select: { id: true } } },
  });
  if (!task) throw new Error("ไม่พบงาน");

  const isAllowed =
    isTaskAssignee(task, session.user.id) ||
    task.creatorId === session.user.id ||
    ["CEO", "ADMIN", "MANAGER"].includes(session.user.role) ||
    (await memberCanComment(task.projectId, session.user.id, session.user.role));
  if (!isAllowed) throw new Error("ไม่มีสิทธิ์คอมเมนต์");

  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, image: true },
  });

  const comment = await prisma.taskComment.create({
    data: {
      taskId,
      parentId: parentId || null,
      source: "MANUAL",
      externalId: randomUUID(),
      authorName: me?.name ?? null,
      authorEmail: me?.email ?? null,
      authorImage: me?.image ?? null,
      body: body.trim(),
      remoteCreatedAt: new Date(),
    },
  });

  // Notify: assignee (if not author) + any @mentions
  const mentionedIds = await resolveMentions(body);
  const notifyIds = new Set<string>(mentionedIds);
  if (task.assigneeId !== session.user.id) notifyIds.add(task.assigneeId);
  notifyIds.delete(session.user.id); // don't notify author

  if (notifyIds.size > 0) {
    await notifyCommenters(Array.from(notifyIds), {
      taskId,
      taskTitle: task.title,
      authorName: me?.name ?? me?.email ?? "Someone",
      snippet: body.slice(0, 160),
      mentioned: mentionedIds,
    });
  }

  revalidatePath(`/tasks/${taskId}`);
  return { id: comment.id };
}

export async function updateTaskComment(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const { commentId, body } = updateSchema.parse(input);

  const c = await prisma.taskComment.findUnique({
    where: { id: commentId },
    select: { authorEmail: true, source: true, taskId: true },
  });
  if (!c) throw new Error("ไม่พบความคิดเห็น");
  if (c.source !== "MANUAL") throw new Error("แก้ไขได้เฉพาะ comment ของระบบ");

  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true },
  });
  if (c.authorEmail !== me?.email) throw new Error("แก้ไขได้เฉพาะเจ้าของความคิดเห็น");

  await prisma.taskComment.update({
    where: { id: commentId },
    data: { body: body.trim(), remoteUpdatedAt: new Date() },
  });
  revalidatePath(`/tasks/${c.taskId}`);
}

export async function deleteTaskComment(commentId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");

  const c = await prisma.taskComment.findUnique({
    where: { id: commentId },
    select: { authorEmail: true, source: true, taskId: true },
  });
  if (!c) throw new Error("ไม่พบความคิดเห็น");
  if (c.source !== "MANUAL") throw new Error("ลบได้เฉพาะ comment ของระบบ");

  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true },
  });
  const isAuthor = c.authorEmail === me?.email;
  const isAdmin = ["CEO", "ADMIN"].includes(session.user.role);
  const isHr = me?.email != null && HR_EMAILS.has(me.email.toLowerCase());
  if (!isAuthor && !isAdmin && !isHr) throw new Error("ลบได้เฉพาะเจ้าของความคิดเห็น");

  await prisma.taskComment.delete({ where: { id: commentId } });
  revalidatePath(`/tasks/${c.taskId}`);
}

/**
 * Parse @mentions from body text. Matches @Name or @email — loose match on
 * first word(s) after @ against user.name (case-insensitive).
 */
async function resolveMentions(body: string): Promise<string[]> {
  const matches = Array.from(body.matchAll(/@([^\s@,;.!?]{2,40})/g)).map((m) => m[1]);
  if (matches.length === 0) return [];

  const unique = Array.from(new Set(matches.map((s) => s.toLowerCase())));
  // Lookup by case-insensitive name or email prefix
  const users = await prisma.user.findMany({
    where: {
      active: true,
      OR: unique.flatMap((m) => [
        { name: { equals: m, mode: "insensitive" as const } },
        { name: { startsWith: m, mode: "insensitive" as const } },
        { email: { startsWith: m, mode: "insensitive" as const } },
      ]),
    },
    select: { id: true },
    take: 20,
  });
  return users.map((u) => u.id);
}

async function notifyCommenters(
  userIds: string[],
  ctx: { taskId: string; taskTitle: string; authorName: string; snippet: string; mentioned?: string[] },
) {
  const targets = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, email: true },
  });
  const url = `${APP_URL}/tasks/${ctx.taskId}`;
  const more = ctx.snippet.length >= 160 ? "..." : "";

  for (const u of targets) {
    await prisma.notification.create({
      data: {
        userId: u.id,
        channel: "IN_APP",
        status: "PENDING",
        subject: ctx.mentioned?.includes(u.id) ? `${ctx.authorName} กล่าวถึงคุณในคอมเมนต์` : "มีความคิดเห็นใหม่ในงานของคุณ",
        body: ctx.snippet,
        payload: { type: "task_comment", taskId: ctx.taskId },
      },
    });
    if (u.email) {
      try {
        await sendMail({
          to: u.email,
          subject: `💬 ${ctx.authorName} คอมเมนต์ในงาน: ${ctx.taskTitle}`,
          html:
            `<p><strong>${escapeHtml(ctx.authorName)}</strong> แสดงความคิดเห็นในงาน “${escapeHtml(ctx.taskTitle)}”</p>` +
            `<blockquote style="border-left:3px solid #ddd;padding-left:10px;color:#555">${escapeHtml(ctx.snippet)}${more}</blockquote>` +
            `<p><a href="${url}">เปิดงาน →</a></p>`,
        });
      } catch (e) {
        console.error("email notify comment fail:", e);
      }
    }
  }
}
