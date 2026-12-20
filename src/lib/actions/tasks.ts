"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { TaskStatus, TaskPriority, TaskSource } from "@prisma/client";
import { resolveBoardColumns, statusForStage, stageForStatus } from "@/lib/projects/boards";
import { linePush } from "@/lib/integrations/line";
import { formatThaiDate, formatTime } from "@/lib/utils";
import { emailTaskWatchers } from "@/lib/tasks/mail";
import { getProjectAccess, type ProjectCap } from "@/lib/projects/access";
import { isTaskAssignee } from "@/lib/tasks/tasks";
import { APP_URL, isHrEmail } from "@/lib/site-config";

// สิทธิ์แก้การ์ด (additive): เป็น assignee เอง, หรือ admin, หรือสมาชิกโปรเจกต์ที่มี capability ที่ต้องการ.
// projectId ถูกดึงเองเมื่อจำเป็น (เฉพาะกรณีไม่ใช่ assignee/admin) เพื่อไม่ต้องแก้ select ทุกที่.
async function canActOnTask(taskId: string, assigneeId: string | null, user: { id: string; role: string }, cap: ProjectCap = "task.edit"): Promise<boolean> {
  if (assigneeId === user.id) return true;
  if (["CEO", "ADMIN", "MANAGER"].includes(user.role)) return true;
  const t = await prisma.task.findUnique({
    where: { id: taskId },
    select: { projectId: true, assignees: { select: { id: true } } },
  });
  if (!t) return false;
  // co-assignee = เจ้าของการ์ดเช่นกัน → ย้าย/แก้การ์ดตัวเองได้ แม้ไม่ใช่ primary
  if (t.assignees.some((a) => a.id === user.id)) return true;
  if (!t.projectId) return false;
  const access = await getProjectAccess(t.projectId, user.id, user.role);
  return !!access && access.caps.has(cap);
}

const createSchema = z.object({
  title: z.string().min(1, "กรุณากรอกชื่องาน").max(200),
  description: z.string().optional().nullable(),
  priority: z.nativeEnum(TaskPriority).default("MEDIUM"),
  dueDate: z.string().optional().nullable(),
  estimatedMinutes: z.coerce.number().int().positive().optional().nullable(),
  assigneeId: z.string().optional().nullable(),
  assigneeIds: z.array(z.string()).optional(), // multiple assignees; first = primary (for KPIs)
  projectId: z.string().optional().nullable(),
  board: z.string().max(60).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

const STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: "รอทำ",
  IN_PROGRESS: "กำลังทำ",
  BLOCKED: "ติดขัด",
  DONE: "เสร็จ 🎉",
  CANCELLED: "ยกเลิก",
};

export async function createTask(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = createSchema.parse(input);

  // งานในโปรเจกต์: ต้องมีสิทธิ์ task.create (admin/owner/สมาชิกที่ได้สิทธิ์). งานส่วนตัว (ไม่มี projectId) สร้างได้เสมอ.
  if (data.projectId) {
    const access = await getProjectAccess(data.projectId, session.user.id, session.user.role);
    if (!access) throw new Error("ไม่พบโปรเจกต์");
    if (!access.caps.has("task.create")) throw new Error("คุณไม่มีสิทธิ์สร้างงานในโปรเจกต์นี้");
  }

  // Who gets assigned? Anyone can delegate to any active member of the company.
  // assigneeIds (multi) takes precedence; the first one is the primary (drives KPIs).
  // Falls back to the legacy single assigneeId, then to the creator (ทำเอง).
  const requested = (data.assigneeIds && data.assigneeIds.length > 0)
    ? data.assigneeIds
    : (data.assigneeId ? [data.assigneeId] : []);
  let assigneeIds: string[] = [session.user.id];
  if (requested.length > 0) {
    const valid = await prisma.user.findMany({
      where: { id: { in: requested }, active: true, status: "APPROVED" },
      select: { id: true },
    });
    const validSet = new Set(valid.map((v) => v.id));
    // preserve requested order, drop invalid ids
    const ordered = requested.filter((id) => validSet.has(id));
    if (ordered.length === 0) throw new Error("ไม่พบผู้รับมอบหมายงาน");
    assigneeIds = ordered;
  }
  const assigneeId = assigneeIds[0];

  // Per-project running code (e.g. PRJ-12). Separate sequence per project.
  let projectSeq: number | null = null;
  let code: string | null = null;
  if (data.projectId) {
    const proj = await prisma.project.findUnique({ where: { id: data.projectId }, select: { slug: true } });
    if (proj) {
      const agg = await prisma.task.aggregate({ where: { projectId: data.projectId }, _max: { projectSeq: true } });
      projectSeq = (agg._max.projectSeq ?? 0) + 1;
      code = `${proj.slug.toUpperCase()}-${projectSeq}`;
    }
  }

  const task = await prisma.task.create({
    data: {
      title: data.title,
      description: data.description,
      priority: data.priority,
      dueDate: data.dueDate ? new Date(data.dueDate) : null,
      estimatedMinutes: data.estimatedMinutes,
      source: TaskSource.MANUAL,
      assigneeId,
      creatorId: session.user.id,
      projectId: data.projectId || null,
      board: data.board ?? null,
      tags: data.tags ?? [],
      projectSeq,
      code,
      assignees: { connect: assigneeIds.map((id) => ({ id })) },
    },
    include: {
      assignee: { select: { id: true, name: true, email: true, lineUserId: true } },
      creator: { select: { id: true, name: true, email: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      action: "task.create",
      entity: "task",
      entityId: task.id,
      metadata: { title: task.title, assigneeId, delegated: assigneeId !== session.user.id },
    },
  });

  // Notify every assignee the creator delegated to (not the creator themselves).
  const notifyIds = assigneeIds.filter((id) => id !== session.user.id);
  if (notifyIds.length > 0) {
    const creatorName = task.creator?.name ?? "Admin";
    await prisma.notification.createMany({
      data: notifyIds.map((userId) => ({
        userId,
        channel: "IN_APP" as const,
        status: "PENDING" as const,
        subject: "มีงานใหม่",
        body: `${creatorName} มอบหมายงานให้คุณ: ${task.title}`,
        payload: { taskId: task.id },
      })),
    });
    const recipients = await prisma.user.findMany({
      where: { id: { in: notifyIds }, lineUserId: { not: null } },
      select: { lineUserId: true },
    });
    for (const r of recipients) {
      if (!r.lineUserId) continue;
      try {
        await linePush(
          r.lineUserId,
          `📬 มีงานใหม่จาก ${creatorName}\n\n` +
            `${task.title}\n` +
            `ความสำคัญ: ${task.priority}\n` +
            (task.dueDate ? `กำหนด: ${formatThaiDate(task.dueDate)} เวลา ${formatTime(task.dueDate)} น.\n` : "") +
            `\n→ ${APP_URL}/tasks/${task.id}`,
        );
      } catch {}
    }
    await emailTaskWatchers(notifyIds, {
      heading: "มีงานใหม่",
      title: task.title,
      line: `${creatorName} มอบหมายงานให้คุณ`,
      actor: creatorName,
      meta: [
        { label: "ความสำคัญ", value: task.priority },
        ...(task.dueDate ? [{ label: "กำหนดส่ง", value: `${formatThaiDate(task.dueDate)} ${formatTime(task.dueDate)}` }] : []),
      ],
      taskId: task.id,
    });
  }

  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  revalidatePath("/ceo/tasks");
  return task;
}

// Set the full set of responsible people (assignees) on a task. A task always
// has a PRIMARY assignee (`assigneeId`, drives KPIs/my-tasks): pass primaryId to
// choose it, else the current primary is kept (or the first one is promoted).
export async function setTaskAssignees(taskId: string, userIds: string[], primaryId?: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { assigneeId: true, creatorId: true, title: true, assignees: { select: { id: true } } },
  });
  if (!task) throw new Error("Task not found");
  const canSetAssignees =
    task.creatorId === session.user.id ||
    (await canActOnTask(taskId, task.assigneeId, session.user));
  if (!canSetAssignees) {
    throw new Error("ไม่มีสิทธิ์แก้ผู้รับผิดชอบ");
  }
  const valid = await prisma.user.findMany({
    where: { id: { in: userIds }, active: true, status: "APPROVED" },
    select: { id: true },
  });
  const validIds = valid.map((u) => u.id);
  if (validIds.length === 0) throw new Error("ต้องมีผู้รับผิดชอบหลักอย่างน้อย 1 คน");
  // Keep a valid primary: requested → current (if still in list) → first.
  const primary = primaryId && validIds.includes(primaryId)
    ? primaryId
    : (task.assigneeId && validIds.includes(task.assigneeId) ? task.assigneeId : validIds[0]);
  await prisma.task.update({
    where: { id: taskId },
    data: { assigneeId: primary, assignees: { set: validIds.map((id) => ({ id })) } },
  });

  // ประวัติ: เปลี่ยนผู้รับผิดชอบ
  await prisma.auditLog.create({
    data: { userId: session.user.id, action: "task.assignees", entity: "task", entityId: taskId, metadata: { title: task.title, count: validIds.length } },
  });

  // Notify everyone newly added — INCLUDING the actor if they added themselves
  // (choosing to be a responsible person should land in your bell too).
  const before = new Set(task.assignees.map((a) => a.id));
  const added = valid.map((u) => u.id).filter((id) => !before.has(id));
  if (added.length > 0) {
    const actorName = session.user.name ?? "บางคน";
    await prisma.notification.createMany({
      data: added.map((userId) => ({
        userId,
        channel: "IN_APP" as const,
        status: "PENDING" as const,
        subject: "คุณถูกมอบหมายงาน",
        body: userId === session.user.id ? `คุณเพิ่มตัวเองเป็นผู้รับผิดชอบ: ${task.title}` : task.title,
        payload: { type: "task_assigned", taskId },
      })),
    });
    // Email everyone except the actor (no need to email yourself).
    const emailIds = added.filter((id) => id !== session.user.id);
    await emailTaskWatchers(emailIds, {
      heading: "คุณถูกมอบหมายงาน",
      title: task.title,
      line: `${actorName} เพิ่มคุณเป็นผู้รับผิดชอบงานนี้`,
      actor: actorName,
      taskId,
    });
  }

  revalidatePath(`/tasks/${taskId}`);
  return { count: valid.length };
}

// Notify a task's watchers (assignee, co-assignees, creator) about an activity —
// excluding whoever performed it. Surfaces in the bell (IN_APP). When opts.email
// is set, also sends a (pretty) email to each watcher. Best-effort.
async function notifyTaskWatchers(
  taskId: string,
  actorId: string,
  subject: string,
  body: string,
  opts?: { email?: boolean; actor?: string },
) {
  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: { title: true, assigneeId: true, creatorId: true, assignees: { select: { id: true } } },
    });
    if (!task) return;
    const ids = new Set<string>();
    if (task.assigneeId) ids.add(task.assigneeId);
    if (task.creatorId) ids.add(task.creatorId);
    for (const a of task.assignees) ids.add(a.id);
    ids.delete(actorId);
    if (ids.size === 0) return;
    await prisma.notification.createMany({
      data: [...ids].map((userId) => ({
        userId, channel: "IN_APP" as const, status: "PENDING" as const, subject, body, payload: { taskId },
      })),
    });
    if (opts?.email) {
      await emailTaskWatchers([...ids], { heading: subject, title: task.title, line: body, actor: opts.actor, taskId });
    }
  } catch {}
}

// Assign / move a task to a discipline board (or clear it with null).
export async function updateTaskBoard(taskId: string, board: string | null) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { assigneeId: true, projectId: true, title: true, board: true },
  });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("ไม่มีสิทธิ์แก้บอร์ดของงานนี้");
  }
  // The board must be one of this task's project's boards (or null to clear).
  if (board) {
    if (!task.projectId) throw new Error("งานนี้ไม่ได้อยู่ในโปรเจกต์");
    const exists = await prisma.projectBoard.findUnique({
      where: { projectId_key: { projectId: task.projectId, key: board } },
      select: { id: true },
    });
    if (!exists) throw new Error("บอร์ดไม่ถูกต้อง");
  }

  await prisma.task.update({ where: { id: taskId }, data: { board, ...(board ? {} : { stage: null }) } });
  if (board !== task.board) {
    await prisma.auditLog.create({ data: { userId: session.user.id, action: "task.board", entity: "task", entityId: taskId, metadata: { title: task.title } } });
    await notifyTaskWatchers(taskId, session.user.id, "ย้ายบอร์ด", `${session.user.name ?? "บางคน"} ย้ายงาน "${task.title}" ไปบอร์ดใหม่`, { email: true, actor: session.user.name ?? undefined });
  }
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { board };
}

// Related links (prod/uat/figma/...). Assignee or manager+ only.
const linksSchema = z
  .array(z.object({ label: z.string().trim().min(1).max(60), url: z.string().trim().min(1).max(2000) }))
  .max(30);

export async function updateTaskLinks(taskId: string, input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { assigneeId: true } });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("ไม่มีสิทธิ์แก้ลิงก์");
  }
  const links = linksSchema.parse(input);
  await prisma.task.update({ where: { id: taskId }, data: { links } });
  revalidatePath(`/tasks/${taskId}`);
  return { count: links.length };
}

// Work log (time tracking) — anyone allowed to comment can log time.
export async function addTaskWorklog(taskId: string, minutes: number, note: string | null) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 60 * 24 * 7) throw new Error("เวลาไม่ถูกต้อง");
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { assigneeId: true, creatorId: true, assignees: { select: { id: true } } } });
  if (!task) throw new Error("Task not found");
  if (
    !isTaskAssignee(task, session.user.id) &&
    task.creatorId !== session.user.id &&
    !["CEO", "ADMIN", "MANAGER"].includes(session.user.role)
  ) {
    throw new Error("ไม่มีสิทธิ์บันทึกเวลา");
  }
  await prisma.taskWorklog.create({
    data: { taskId, userId: session.user.id, minutes: Math.round(minutes), note: note?.trim() || null },
  });
  revalidatePath(`/tasks/${taskId}`);
  return { ok: true };
}

export async function deleteTaskWorklog(worklogId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const w = await prisma.taskWorklog.findUnique({ where: { id: worklogId }, select: { userId: true, taskId: true } });
  if (!w) throw new Error("Not found");
  if (w.userId !== session.user.id && !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("ลบได้เฉพาะของตัวเอง");
  await prisma.taskWorklog.delete({ where: { id: worklogId } });
  revalidatePath(`/tasks/${w.taskId}`);
  return { ok: true };
}

// Save the card's bug list (JSON). Assignee or manager+ only.
const bugItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().max(300),
  status: z.enum(["open", "fixed"]),
  feedbackId: z.string().nullable().optional(),
  createdAt: z.string(),
});
export async function updateTaskBugs(taskId: string, bugs: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { assigneeId: true, title: true, bugs: true } });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("ไม่มีสิทธิ์แก้ bug");
  }
  const parsed = z.array(bugItemSchema).max(500).parse(bugs);

  // Detect newly-added bugs (ids not present before) so we can ping the dev.
  let prevIds = new Set<string>();
  try {
    const old = JSON.parse(task.bugs ?? "[]");
    if (Array.isArray(old)) prevIds = new Set(old.map((b) => b?.id).filter(Boolean));
  } catch {}
  const added = parsed.filter((b) => !prevIds.has(b.id));

  await prisma.task.update({ where: { id: taskId }, data: { bugs: JSON.stringify(parsed) } });

  // Notify the assignee(s)/creator (minus whoever added it) — in-app (LINE for employees is off).
  if (added.length > 0) {
    const subject = added.length === 1 ? "มี bug ใหม่ในงานของคุณ" : `มี bug ใหม่ ${added.length} รายการในงานของคุณ`;
    const body = added.length === 1
      ? `🐞 “${added[0].title || "ไม่มีชื่อ"}” · งาน “${task.title}”`
      : `🐞 ${added.map((b) => b.title || "ไม่มีชื่อ").slice(0, 3).join(", ")}${added.length > 3 ? " …" : ""} · งาน “${task.title}”`;
    await notifyTaskWatchers(taskId, session.user.id, subject, body);
  }

  revalidatePath(`/tasks/${taskId}`);
}

// Change a task's priority. Assignee or manager+ only.
export async function updateTaskPriority(taskId: string, priority: TaskPriority) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { assigneeId: true, title: true } });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("ไม่มีสิทธิ์แก้ความสำคัญ");
  }
  await prisma.task.update({ where: { id: taskId }, data: { priority } });
  await prisma.auditLog.create({ data: { userId: session.user.id, action: "task.priority", entity: "task", entityId: taskId, metadata: { title: task.title, to: priority } } });
  await notifyTaskWatchers(taskId, session.user.id, "แก้ไขความสำคัญ", `${session.user.name ?? "บางคน"} เปลี่ยนความสำคัญงาน "${task.title}"`);
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  return { priority };
}

// Set/clear a task's due date. Assignee or manager+ only.
export async function updateTaskDueDate(taskId: string, iso: string | null) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { assigneeId: true, title: true } });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("ไม่มีสิทธิ์แก้กำหนดส่ง");
  }
  await prisma.task.update({ where: { id: taskId }, data: { dueDate: iso ? new Date(iso) : null } });
  await prisma.auditLog.create({ data: { userId: session.user.id, action: "task.due", entity: "task", entityId: taskId, metadata: { title: task.title, cleared: !iso } } });
  await notifyTaskWatchers(taskId, session.user.id, "แก้ไขกำหนดส่ง", `${session.user.name ?? "บางคน"} ${iso ? "ตั้ง" : "ล้าง"}กำหนดส่งงาน "${task.title}"`);
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  return { dueDate: iso };
}

// Edit a task's description (Markdown). Assignee or manager+ only.
export async function updateTaskDescription(taskId: string, description: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { assigneeId: true, title: true } });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("ไม่มีสิทธิ์แก้ไขรายละเอียดงานนี้");
  }
  await prisma.task.update({ where: { id: taskId }, data: { description: description.trim() || null } });
  await prisma.auditLog.create({ data: { userId: session.user.id, action: "task.description", entity: "task", entityId: taskId, metadata: { title: task.title } } });
  await notifyTaskWatchers(taskId, session.user.id, "แก้ไขรายละเอียด", `${session.user.name ?? "บางคน"} แก้ไขรายละเอียดงาน "${task.title}"`);
  revalidatePath(`/tasks/${taskId}`);
  return { description: description.trim() || null };
}

// Rename a task's title. Assignee or manager+ (or project task.edit) only.
export async function updateTaskTitle(taskId: string, title: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const clean = title.trim();
  if (!clean) throw new Error("กรุณากรอกชื่องาน");
  if (clean.length > 200) throw new Error("ชื่องานต้องไม่เกิน 200 ตัวอักษร");
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { assigneeId: true, title: true } });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("ไม่มีสิทธิ์แก้ชื่องานนี้");
  }
  if (clean === task.title) return { title: task.title };
  await prisma.task.update({ where: { id: taskId }, data: { title: clean } });
  await prisma.auditLog.create({ data: { userId: session.user.id, action: "task.title", entity: "task", entityId: taskId, metadata: { from: task.title, to: clean } } });
  await notifyTaskWatchers(taskId, session.user.id, "แก้ไขชื่องาน", `${session.user.name ?? "บางคน"} เปลี่ยนชื่องาน "${task.title}" เป็น "${clean}"`);
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/tasks");
  return { title: clean };
}

// Move a task to a workflow stage (board column). Separate from `status` (KPIs).
export async function updateTaskStage(taskId: string, stage: string | null) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { assigneeId: true, board: true, stage: true, title: true, startedAt: true, project: { select: { boardConfig: true } } },
  });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("ไม่มีสิทธิ์แก้ stage ของงานนี้");
  }

  // Stage drives status via the column's type (keeps KPIs / project % in sync).
  const now = new Date();
  const cols = task.board ? resolveBoardColumns(task.project?.boardConfig, task.board) : [];
  const status = stage && task.board ? statusForStage(stage, cols) : null;
  await prisma.task.update({
    where: { id: taskId },
    data: {
      stage,
      ...(status
        ? {
            status,
            startedAt: status === "IN_PROGRESS" && !task.startedAt ? now : task.startedAt,
            completedAt: status === "DONE" ? now : null,
          }
        : {}),
    },
  });

  // Record the column move in the task's Activity → ประวัติ feed.
  if (stage !== task.stage) {
    const colLabel = (id: string | null) => cols.find((c) => c.id === id)?.label ?? id ?? "—";
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "task.stage",
        entity: "task",
        entityId: taskId,
        metadata: { fromLabel: colLabel(task.stage), toLabel: colLabel(stage), board: task.board, title: task.title },
      },
    });
    await notifyTaskWatchers(taskId, session.user.id, "ย้ายการ์ด", `${session.user.name ?? "บางคน"} ย้าย "${task.title}" → ${colLabel(stage)}`, { email: true, actor: session.user.name ?? undefined });
  }
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/dashboard");
  return { stage };
}

// Move a task to a specific board + column (used when a mirrored/linked card is
// dragged onto another board — it "adopts" the card to that board).
export async function moveTaskToColumn(taskId: string, board: string, colId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { assigneeId: true, board: true, stage: true, title: true, startedAt: true, project: { select: { boardConfig: true, boards: { select: { key: true, label: true } } } } },
  });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("ไม่มีสิทธิ์ย้ายงานนี้");
  }
  const now = new Date();
  const cols = resolveBoardColumns(task.project?.boardConfig, board);
  const status = statusForStage(colId, cols);
  await prisma.task.update({
    where: { id: taskId },
    data: {
      board,
      stage: colId,
      status,
      startedAt: status === "IN_PROGRESS" && !task.startedAt ? now : task.startedAt,
      completedAt: status === "DONE" ? now : null,
    },
  });

  // Record the cross-board move in the task's Activity → ประวัติ feed.
  if (board !== task.board || colId !== task.stage) {
    const toLabel = cols.find((c) => c.id === colId)?.label ?? colId;
    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "task.stage",
        entity: "task",
        entityId: taskId,
        metadata: { toLabel: `${task.project?.boards.find((b) => b.key === board)?.label ?? board} · ${toLabel}`, board, title: task.title },
      },
    });
    await notifyTaskWatchers(taskId, session.user.id, "ย้ายการ์ด", `${session.user.name ?? "บางคน"} ย้าย "${task.title}" → ${task.project?.boards.find((b) => b.key === board)?.label ?? board} · ${toLabel}`, { email: true, actor: session.user.name ?? undefined });
  }
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}

// Compact task data for the board quick-view modal (no comments/attachments body).
export async function getTaskQuickView(id: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({
    where: { id },
    select: {
      id: true,
      number: true,
      code: true,
      title: true,
      description: true,
      status: true,
      priority: true,
      dueDate: true,
      board: true,
      stage: true,
      assignee: { select: { id: true, name: true, image: true } },
      project: { select: { name: true, slug: true } },
      _count: { select: { comments: true, attachments: true } },
    },
  });
  if (!task) return null;
  if (task.assignee.id !== session.user.id && !["CEO", "ADMIN", "MANAGER"].includes(session.user.role)) {
    return null;
  }
  return task;
}

// Full data for the board quick-view modal: quick-view fields + comments + file
// attachments, so the modal can show comments and let you view files inline.
export async function getTaskModalData(id: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const task = await prisma.task.findUnique({
    where: { id },
    select: {
      id: true, number: true, code: true, title: true, description: true,
      status: true, priority: true, dueDate: true, board: true, stage: true, source: true, tags: true,
      assigneeId: true, creatorId: true,
      assignee: { select: { id: true, name: true, image: true } },
      assignees: { select: { id: true, name: true, image: true, email: true, position: true }, orderBy: { name: "asc" } },
      project: { select: { name: true, slug: true, boards: { select: { key: true, label: true } }, members: { select: { id: true, name: true, image: true, email: true }, orderBy: { name: "asc" } } } },
      attachments: {
        where: { commentId: null },
        orderBy: { createdAt: "asc" },
        select: { id: true, filename: true, mimeType: true, size: true, isImage: true, isVideo: true },
      },
      comments: {
        orderBy: { remoteCreatedAt: "asc" },
        include: { attachments: { select: { id: true, filename: true, isImage: true } } },
      },
    },
  });
  if (!task) return null;
  if (task.source === "JIRA") return null;
  // ดูการ์ดได้ถ้า: เป็นผู้รับผิดชอบ (primary/co), ผู้สร้าง, สมาชิกโปรเจกต์ หรือ admin
  // (ตรงกับ TaskDetailView — ไม่งั้นผู้สร้างที่ assign ให้คนอื่นกดเปิด quick view ไม่ได้)
  const uid = session.user.id;
  const isAdmin = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);
  const isAssignee = isTaskAssignee(task, uid);
  const isProjMember = !!task.project?.members?.some((m) => m.id === uid);
  if (!isAssignee && task.creatorId !== uid && !isProjMember && !isAdmin) {
    return null;
  }

  // Refresh author name/image from current User rows (renames propagate to old comments).
  const manualEmails = Array.from(
    new Set(task.comments.filter((c) => c.source === "MANUAL" && c.authorEmail).map((c) => c.authorEmail as string)),
  );
  const authorsByEmail = manualEmails.length
    ? new Map(
        (await prisma.user.findMany({ where: { email: { in: manualEmails } }, select: { email: true, name: true, image: true } }))
          .map((u) => [u.email, u]),
      )
    : new Map<string, { email: string; name: string | null; image: string | null }>();

  const canModerate = ["CEO", "ADMIN"].includes(session.user.role) ||
    isHrEmail(session.user.email);

  const comments = task.comments.map((c) => {
    const live = c.authorEmail ? authorsByEmail.get(c.authorEmail) : null;
    return {
      id: c.id,
      parentId: c.parentId,
      source: c.source,
      authorName: live?.name ?? c.authorName,
      authorEmail: c.authorEmail,
      authorImage: live?.image ?? c.authorImage,
      body: c.body,
      remoteCreatedAt: c.remoteCreatedAt.toISOString(),
      remoteUpdatedAt: c.remoteUpdatedAt ? c.remoteUpdatedAt.toISOString() : null,
      canEdit: c.source === "MANUAL" && c.authorEmail === session.user.email,
      canDelete: c.source === "MANUAL" && (c.authorEmail === session.user.email || canModerate),
      attachments: c.attachments.map((a) => ({ id: a.id, filename: a.filename, isImage: a.isImage })),
    };
  });

  // คนที่ mention ได้ในคอมเมนต์ = สมาชิกโปรเจค + ผู้รับผิดชอบงาน (ตัดซ้ำด้วย id)
  const people = Array.from(
    new Map(
      [...(task.project?.members ?? []), ...task.assignees].map((u) => [u.id, { id: u.id, name: u.name, email: u.email, image: u.image }]),
    ).values(),
  );

  const { source: _source, ...rest } = task;
  void _source;
  return { ...rest, comments, people };
}

export async function updateTaskStatus(taskId: string, status: TaskStatus) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      assignee: { select: { name: true, email: true } },
      creator: { select: { id: true, name: true, email: true, lineUserId: true } },
      project: { select: { boardConfig: true } },
    },
  });
  if (!task) throw new Error("Task not found");
  if (!(await canActOnTask(taskId, task.assigneeId, session.user))) {
    throw new Error("Forbidden");
  }

  const now = new Date();
  // Keep the board column (stage) in sync with status — but don't clobber a more
  // specific in-progress stage (e.g. Defect Log) when status didn't really change.
  let stageSync: { stage?: string } = {};
  if (task.board) {
    const cols = resolveBoardColumns(task.project?.boardConfig, task.board);
    const impliedFromStage = task.stage ? statusForStage(task.stage, cols) : null;
    if (impliedFromStage !== status) {
      stageSync = { stage: stageForStatus(status, cols) };
    }
  }
  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      status,
      ...stageSync,
      startedAt: status === "IN_PROGRESS" && !task.startedAt ? now : task.startedAt,
      completedAt: status === "DONE" ? now : null,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      action: `task.status.${status.toLowerCase()}`,
      entity: "task",
      entityId: taskId,
      metadata: { from: task.status, to: status, title: task.title },
    },
  });

  // Notify creator if different from assignee + status change
  if (task.creator && task.creatorId !== task.assigneeId && task.creatorId) {
    await prisma.notification.create({
      data: {
        userId: task.creatorId,
        channel: "IN_APP",
        status: "PENDING",
        subject: `งานอัพเดท: ${STATUS_LABEL[status]}`,
        body: `${task.assignee?.name ?? "พนักงาน"} อัพเดทงาน "${task.title}" เป็น ${STATUS_LABEL[status]}`,
        payload: { taskId, from: task.status, to: status },
      },
    });
    if (task.creator.lineUserId) {
      try {
        await linePush(
          task.creator.lineUserId,
          `📊 งานอัพเดท: ${STATUS_LABEL[status]}\n\n` +
            `${task.title}\n` +
            `โดย: ${task.assignee?.name ?? task.assignee?.email}\n` +
            `สถานะ: ${STATUS_LABEL[task.status]} → ${STATUS_LABEL[status]}\n\n` +
            `→ ${APP_URL}/tasks/${taskId}`,
        );
      } catch {}
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  revalidatePath("/ceo/tasks");
  return updated;
}

export async function deleteTask(taskId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw new Error("Task not found");
  // ลบงานได้: CEO/ADMIN/MANAGER, หรือสมาชิกโปรเจกต์ที่มีสิทธิ์ task.delete (เจ้าของโปรเจกต์รวมอยู่แล้ว). NOT assignee.
  let canDelete = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);
  if (!canDelete && task.projectId) {
    const access = await getProjectAccess(task.projectId, session.user.id, session.user.role);
    canDelete = !!access && access.caps.has("task.delete");
  }
  if (!canDelete) {
    throw new Error("Forbidden");
  }

  await prisma.task.delete({ where: { id: taskId } });
  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      action: "task.delete",
      entity: "task",
      entityId: taskId,
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/tasks");
}
