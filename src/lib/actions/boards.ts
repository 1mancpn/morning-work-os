"use server";

import { z } from "zod";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { canManageBoards } from "@/lib/projects/board-access";
import { notifyProjectSelection } from "@/lib/projects/notify";

// Anyone allowed to manage this project's boards (see canManageBoards).
async function requireBoardManager(projectId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const ok = await canManageBoards(projectId, session.user.id, session.user.role);
  if (!ok) throw new Error("คุณไม่มีสิทธิ์จัดการบอร์ดของโปรเจกต์นี้");
  return session.user;
}

const labelSchema = z.string().trim().min(1, "กรอกชื่อบอร์ด").max(40);
const colorSchema = z.string().trim().min(1).max(20);

export async function createProjectBoard(projectId: string, label: string) {
  await requireBoardManager(projectId);
  const name = labelSchema.parse(label);
  const count = await prisma.projectBoard.count({ where: { projectId } });
  const key = "b_" + randomUUID().slice(0, 8);
  const board = await prisma.projectBoard.create({
    data: { projectId, key, label: name, color: "zinc", order: count },
  });
  revalidatePath("/projects");
  return { id: board.id, key: board.key, label: board.label, color: board.color, order: board.order };
}

export async function updateProjectBoard(boardId: string, input: { label?: string; color?: string }) {
  const board = await prisma.projectBoard.findUnique({ where: { id: boardId }, select: { projectId: true } });
  if (!board) throw new Error("ไม่พบบอร์ด");
  await requireBoardManager(board.projectId);
  const data: { label?: string; color?: string } = {};
  if (input.label != null) data.label = labelSchema.parse(input.label);
  if (input.color != null) data.color = colorSchema.parse(input.color);
  if (Object.keys(data).length === 0) return { ok: true };
  await prisma.projectBoard.update({ where: { id: boardId }, data });
  revalidatePath("/projects");
  return { ok: true };
}

// Delete a board. Tasks sitting on it are detached (board/stage cleared), NOT deleted.
export async function deleteProjectBoard(boardId: string) {
  const board = await prisma.projectBoard.findUnique({ where: { id: boardId }, select: { projectId: true, key: true } });
  if (!board) throw new Error("ไม่พบบอร์ด");
  await requireBoardManager(board.projectId);
  await prisma.task.updateMany({
    where: { projectId: board.projectId, board: board.key },
    data: { board: null, stage: null },
  });
  // Drop its custom-column config entry, if present.
  const proj = await prisma.project.findUnique({ where: { id: board.projectId }, select: { boardConfig: true } });
  if (proj?.boardConfig) {
    try {
      const cfg = JSON.parse(proj.boardConfig);
      if (cfg && typeof cfg === "object" && board.key in cfg) {
        delete cfg[board.key];
        await prisma.project.update({ where: { id: board.projectId }, data: { boardConfig: JSON.stringify(cfg) } });
      }
    } catch {}
  }
  await prisma.projectBoard.delete({ where: { id: boardId } });
  revalidatePath("/projects");
  return { ok: true };
}

export async function reorderProjectBoards(projectId: string, orderedIds: string[]) {
  await requireBoardManager(projectId);
  const ids = z.array(z.string()).min(1).parse(orderedIds);
  // Confirm every id belongs to this project before renumbering.
  const owned = await prisma.projectBoard.findMany({ where: { projectId }, select: { id: true } });
  const ownedSet = new Set(owned.map((b) => b.id));
  if (!ids.every((id) => ownedSet.has(id))) throw new Error("บอร์ดไม่ถูกต้อง");
  await prisma.$transaction(ids.map((id, i) => prisma.projectBoard.update({ where: { id }, data: { order: i } })));
  revalidatePath("/projects");
  return { ok: true };
}

// Change WHO may manage this project's boards. Only admins or the project owner
// can edit the manager list (not board managers themselves).
export async function setProjectBoardManagers(projectId: string, userIds: string[]) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const isAdmin = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);
  const proj = await prisma.project.findUnique({ where: { id: projectId }, select: { ownerId: true, name: true, slug: true, boardManagers: { select: { id: true } } } });
  if (!proj) throw new Error("ไม่พบโปรเจกต์");
  if (!isAdmin && proj.ownerId !== session.user.id) throw new Error("เฉพาะผู้บริหาร/เจ้าของโปรเจกต์เท่านั้น");
  const ids = z.array(z.string()).parse(userIds);
  await prisma.project.update({
    where: { id: projectId },
    data: { boardManagers: { set: ids.map((id) => ({ id })) } },
  });
  const had = new Set(proj.boardManagers.map((m) => m.id));
  await notifyProjectSelection({ userIds: ids.filter((id) => !had.has(id)), actorId: session.user.id, actorName: session.user.name ?? "บางคน", projectName: proj.name, slug: proj.slug, subject: "คุณถูกตั้งเป็นผู้ดูแลบอร์ด", verb: "ตั้งคุณเป็นผู้ดูแลบอร์ดของ" });
  revalidatePath("/projects");
  revalidatePath("/admin/projects");
  return { ok: true };
}
