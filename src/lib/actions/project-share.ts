"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

// ── Owner side: create / revoke share links (auth required) ────────────────────

async function assertCanManage(projectId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const { id, role } = session.user;
  if (!["CEO", "ADMIN", "MANAGER"].includes(role)) {
    const p = await prisma.project.findFirst({
      where: { id: projectId, OR: [{ ownerId: id }, { members: { some: { id } } }] },
      select: { id: true },
    });
    if (!p) throw new Error("Forbidden");
  }
  return session.user;
}

export async function createProjectShare(projectId: string, mode: "VIEW" | "EDIT", label?: string) {
  const user = await assertCanManage(projectId);
  if (!["VIEW", "EDIT"].includes(mode)) throw new Error("Invalid mode");
  const proj = await prisma.project.findUnique({ where: { id: projectId }, select: { slug: true } });
  if (!proj) throw new Error("ไม่พบโปรเจกต์");
  const share = await prisma.projectShare.create({
    data: { projectId, mode, label: label?.trim() || null, createdById: user.id },
    select: { token: true },
  });
  revalidatePath(`/projects/${proj.slug}`);
  return { token: share.token };
}

// Find a reusable project-wide VIEW link, or mint one — used by the "แชร์ลิงก์"
// button on a meeting note so customers can open /share/<slug>/<token>/note-meeting/<id>.
export async function ensureProjectViewShare(projectId: string) {
  const user = await assertCanManage(projectId);
  const proj = await prisma.project.findUnique({ where: { id: projectId }, select: { slug: true } });
  if (!proj) throw new Error("ไม่พบโปรเจกต์");
  const existing = await prisma.projectShare.findFirst({
    where: { projectId, taskId: null, mode: "VIEW", revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: { token: true },
  });
  if (existing) return { token: existing.token, slug: proj.slug };
  const share = await prisma.projectShare.create({
    data: { projectId, mode: "VIEW", label: "ลิงก์ดูสำหรับลูกค้า", createdById: user.id },
    select: { token: true },
  });
  revalidatePath(`/projects/${proj.slug}`);
  return { token: share.token, slug: proj.slug };
}

export async function createTaskShare(taskId: string, mode: "VIEW" | "EDIT", label?: string) {
  if (!["VIEW", "EDIT"].includes(mode)) throw new Error("Invalid mode");
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { id: true, projectId: true } });
  if (!task?.projectId) throw new Error("งานนี้ไม่ได้อยู่ในโปรเจกต์ จึงแชร์ไม่ได้");
  const user = await assertCanManage(task.projectId);
  const share = await prisma.projectShare.create({
    data: { projectId: task.projectId, taskId, mode, label: label?.trim() || null, createdById: user.id },
    select: { token: true },
  });
  revalidatePath(`/tasks/${taskId}`);
  return { token: share.token };
}

export async function revokeTaskShare(shareId: string) {
  const share = await prisma.projectShare.findUnique({
    where: { id: shareId },
    select: { id: true, projectId: true, taskId: true },
  });
  if (!share) throw new Error("ไม่พบลิงก์");
  await assertCanManage(share.projectId);
  await prisma.projectShare.update({ where: { id: shareId }, data: { revokedAt: new Date() } });
  if (share.taskId) revalidatePath(`/tasks/${share.taskId}`);
}

export async function revokeProjectShare(shareId: string) {
  const share = await prisma.projectShare.findUnique({
    where: { id: shareId },
    select: { id: true, projectId: true, project: { select: { slug: true } } },
  });
  if (!share) throw new Error("ไม่พบลิงก์");
  await assertCanManage(share.projectId);
  await prisma.projectShare.update({ where: { id: shareId }, data: { revokedAt: new Date() } });
  revalidatePath(`/projects/${share.project.slug}`);
}

// ── Guest side: token-validated mutations (NO auth — the token IS the auth) ─────

/** Resolve an active share by token. `requireEdit` enforces EDIT mode. */
async function resolveShare(token: string, requireEdit: boolean) {
  const share = await prisma.projectShare.findUnique({
    where: { token },
    select: { id: true, mode: true, revokedAt: true, projectId: true, taskId: true },
  });
  if (!share || share.revokedAt) throw new Error("ลิงก์นี้ใช้ไม่ได้แล้ว");
  if (requireEdit && share.mode !== "EDIT") throw new Error("ลิงก์นี้เป็นแบบดูอย่างเดียว");
  return share;
}

/**
 * Confirm the task is in scope for this share. A board-share allows any task in its
 * project; a single-card share (taskId set) allows ONLY that one task — otherwise the
 * token would grant edit access to the whole project's tasks.
 */
async function assertTaskInScope(taskId: string, share: { projectId: string; taskId: string | null }) {
  if (share.taskId && share.taskId !== taskId) throw new Error("ลิงก์นี้แชร์เฉพาะการ์ดเดียว");
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId: share.projectId },
    select: { id: true, title: true, assigneeId: true, project: { select: { ownerId: true } } },
  });
  if (!task) throw new Error("ไม่พบงานในโปรเจกต์นี้");
  return task;
}

const GUEST_STATUS_LABELS: Record<string, string> = {
  TODO: "รอเริ่ม", IN_PROGRESS: "กำลังทำ", BLOCKED: "ติดปัญหา", DONE: "เสร็จ", CANCELLED: "ยกเลิก",
};

/**
 * Tell the team when a guest touches a task through a share link. LINE-to-employee
 * is globally disabled, so this is in-app only — the assignee and the project owner
 * each get a notification (deduped; skip if neither exists).
 */
async function notifyGuestActivity(
  task: { id: string; title: string; assigneeId: string | null; project: { ownerId: string | null } | null },
  subject: string,
  body: string,
) {
  const ids = new Set<string>();
  if (task.assigneeId) ids.add(task.assigneeId);
  if (task.project?.ownerId) ids.add(task.project.ownerId);
  if (ids.size === 0) return;
  await prisma.notification.createMany({
    data: Array.from(ids).map((userId) => ({
      userId,
      channel: "IN_APP" as const,
      status: "PENDING" as const,
      subject,
      body,
      payload: { type: "share_activity", taskId: task.id },
    })),
  });
}

const STATUSES = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE", "CANCELLED"] as const;

export async function shareSetTaskStatus(token: string, taskId: string, status: string) {
  const share = await resolveShare(token, true);
  const task = await assertTaskInScope(taskId, share);
  if (!STATUSES.includes(status as (typeof STATUSES)[number])) throw new Error("สถานะไม่ถูกต้อง");
  await prisma.task.update({
    where: { id: taskId },
    data: {
      status: status as (typeof STATUSES)[number],
      ...(status === "DONE" ? { completedAt: new Date() } : {}),
      ...(status === "IN_PROGRESS" ? { startedAt: new Date() } : {}),
    },
  });
  await notifyGuestActivity(task, "อัปเดตสถานะจากลิงก์แชร์", `“${task.title}” → ${GUEST_STATUS_LABELS[status] ?? status}`);
}

const commentSchema = z.object({
  authorName: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(4000),
});

export async function shareAddComment(token: string, taskId: string, authorName: string, body: string) {
  const share = await resolveShare(token, true);
  const task = await assertTaskInScope(taskId, share);
  const data = commentSchema.parse({ authorName, body });
  await prisma.taskComment.create({
    data: {
      taskId,
      source: "MANUAL",
      externalId: randomUUID(),
      authorName: `${data.authorName} (ผ่านลิงก์แชร์)`,
      authorEmail: null,
      authorImage: null,
      body: data.body,
      remoteCreatedAt: new Date(),
    },
  });
  await notifyGuestActivity(task, `${data.authorName} คอมเมนต์ (ผ่านลิงก์แชร์)`, data.body.slice(0, 160));
}

const detailsSchema = z.object({ description: z.string().max(20000) });

export async function shareEditTaskDetails(token: string, taskId: string, description: string) {
  const share = await resolveShare(token, true);
  await assertTaskInScope(taskId, share);
  const data = detailsSchema.parse({ description });
  await prisma.task.update({ where: { id: taskId }, data: { description: data.description } });
}

// ── Customer acceptance (UAT) — EDIT links only ────────────────────────────────

const REVIEW_VERDICTS = ["APPROVED", "REJECTED"] as const;
const ITEM_STATUSES = ["PENDING", "PASS", "FAIL"] as const;

/** Customer sets the overall verdict for a card (ผ่าน / ไม่ผ่าน-ตีกลับ). */
export async function shareSetTaskReview(token: string, taskId: string, verdict: string, guestName?: string) {
  const share = await resolveShare(token, true);
  const task = await assertTaskInScope(taskId, share);
  if (!REVIEW_VERDICTS.includes(verdict as (typeof REVIEW_VERDICTS)[number])) throw new Error("ค่าตรวจรับไม่ถูกต้อง");
  const by = guestName?.trim().slice(0, 80) || null;
  await prisma.task.update({
    where: { id: taskId },
    data: { customerReview: verdict, customerReviewAt: new Date(), customerReviewBy: by },
  });
  const label = verdict === "APPROVED" ? "ผ่าน" : "ไม่ผ่าน (ตีกลับ)";
  await notifyGuestActivity(task, `ลูกค้าตรวจรับงาน: ${label}`, `“${task.title}” — ${by ?? "ลูกค้า"} กด “${label}”`);
}

/** Customer ticks one acceptance-checklist item PASS / FAIL / PENDING. */
export async function shareSetReviewItem(token: string, taskId: string, itemId: string, status: string, guestName?: string) {
  const share = await resolveShare(token, true);
  const task = await assertTaskInScope(taskId, share);
  if (!ITEM_STATUSES.includes(status as (typeof ITEM_STATUSES)[number])) throw new Error("สถานะไม่ถูกต้อง");
  const item = await prisma.taskReviewItem.findFirst({ where: { id: itemId, taskId }, select: { id: true, label: true } });
  if (!item) throw new Error("ไม่พบหัวข้อตรวจรับ");
  const by = guestName?.trim().slice(0, 80) || null;
  await prisma.taskReviewItem.update({
    where: { id: itemId },
    data: { status, reviewedBy: by, reviewedAt: status === "PENDING" ? null : new Date() },
  });
  if (status !== "PENDING") {
    const lbl = status === "PASS" ? "ผ่าน" : "ไม่ผ่าน";
    await notifyGuestActivity(task, `ลูกค้าตรวจรับหัวข้อ: ${lbl}`, `“${item.label}” → ${lbl}`);
  }
}
