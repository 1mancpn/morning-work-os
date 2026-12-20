"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { isTaskAssignee } from "@/lib/tasks/tasks";

// Team-side management of a task's customer-acceptance checklist + verdict.
// Customers tick/verdict from a share link (see project-share.ts); these actions
// are the in-app counterpart used on /tasks/[id].

async function assertCanManageTask(taskId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { id: true, assigneeId: true, assignees: { select: { id: true } } } });
  if (!task) throw new Error("ไม่พบงาน");
  if (!isTaskAssignee(task, session.user.id) && !["CEO", "ADMIN", "MANAGER"].includes(session.user.role)) {
    throw new Error("Forbidden");
  }
  return task;
}

const labelSchema = z.string().trim().min(1, "กรอกหัวข้อ").max(300);

/** Add one acceptance-criteria item the customer will tick. */
export async function addReviewItem(taskId: string, label: string) {
  await assertCanManageTask(taskId);
  const text = labelSchema.parse(label);
  const last = await prisma.taskReviewItem.findFirst({ where: { taskId }, orderBy: { order: "desc" }, select: { order: true } });
  await prisma.taskReviewItem.create({ data: { taskId, label: text, order: (last?.order ?? 0) + 1 } });
  revalidatePath(`/tasks/${taskId}`);
}

export async function deleteReviewItem(taskId: string, itemId: string) {
  await assertCanManageTask(taskId);
  await prisma.taskReviewItem.deleteMany({ where: { id: itemId, taskId } });
  revalidatePath(`/tasks/${taskId}`);
}

export async function editReviewItem(taskId: string, itemId: string, label: string) {
  await assertCanManageTask(taskId);
  const text = labelSchema.parse(label);
  await prisma.taskReviewItem.updateMany({ where: { id: itemId, taskId }, data: { label: text } });
  revalidatePath(`/tasks/${taskId}`);
}

/**
 * Send the card back to the customer for re-acceptance after rework: clear the
 * overall verdict and reset every FAIL item to PENDING (keeps PASS items ticked).
 */
export async function requestReReview(taskId: string) {
  await assertCanManageTask(taskId);
  await prisma.task.update({ where: { id: taskId }, data: { customerReview: null, customerReviewAt: null, customerReviewBy: null } });
  await prisma.taskReviewItem.updateMany({ where: { taskId, status: "FAIL" }, data: { status: "PENDING", reviewedAt: null } });
  revalidatePath(`/tasks/${taskId}`);
}

const urlSchema = z.string().trim().max(2000);

/** Team sets the UAT link — the live feature URL the customer tests. */
export async function setTaskUatUrl(taskId: string, url: string) {
  await assertCanManageTask(taskId);
  const u = urlSchema.parse(url);
  await prisma.task.update({ where: { id: taskId }, data: { uatUrl: u || null } });
  revalidatePath(`/tasks/${taskId}`);
}

/** Team maintains the per-project customer-reviewer name list (the dropdown shown on EDIT share links). */
export async function setProjectCustomerReviewers(projectId: string, names: string[]) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const proj = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, slug: true, ownerId: true, members: { select: { id: true } } },
  });
  if (!proj) throw new Error("ไม่พบโปรเจกต์");
  const canManage =
    ["CEO", "ADMIN", "MANAGER"].includes(session.user.role) ||
    proj.ownerId === session.user.id ||
    proj.members.some((m) => m.id === session.user.id);
  if (!canManage) throw new Error("Forbidden");
  const clean = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean))).slice(0, 50);
  await prisma.project.update({ where: { id: projectId }, data: { customerReviewers: clean.length ? JSON.stringify(clean) : null } });
  revalidatePath(`/projects/${proj.slug}`);
}
