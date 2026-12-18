"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { Role } from "@prisma/client";

async function requireAdmin() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  return session.user;
}

export async function updateUserRole(userId: string, role: Role) {
  const admin = await requireAdmin();
  if (userId === admin.id && role !== admin.role) {
    throw new Error("ไม่สามารถเปลี่ยน role ตัวเองได้");
  }
  await prisma.user.update({ where: { id: userId }, data: { role } });
  await prisma.auditLog.create({
    data: {
      userId: admin.id,
      action: "admin.user.role_change",
      entity: "user",
      entityId: userId,
      metadata: { newRole: role },
    },
  });
  revalidatePath("/ceo/teams");
}

export async function toggleUserActive(userId: string, active: boolean) {
  const admin = await requireAdmin();
  if (userId === admin.id && !active) {
    throw new Error("ไม่สามารถปิดบัญชีตัวเองได้");
  }
  await prisma.user.update({ where: { id: userId }, data: { active } });
  // Disabling must end existing logins too (DB sessions otherwise live 30 days).
  if (!active) await prisma.session.deleteMany({ where: { userId } });
  await prisma.auditLog.create({
    data: {
      userId: admin.id,
      action: active ? "admin.user.activate" : "admin.user.deactivate",
      entity: "user",
      entityId: userId,
    },
  });
  revalidatePath("/ceo/teams");
}

const teamSchema = z.object({
  name: z.string().min(1).max(80),
  slug: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "slug ใช้ได้แค่ตัวพิมพ์เล็ก/ตัวเลข/ขีด"),
  description: z.string().optional().nullable(),
  managerId: z.string().optional().nullable(),
});

export async function createTeam(input: unknown) {
  const admin = await requireAdmin();
  const data = teamSchema.parse(input);
  const team = await prisma.team.create({
    data: {
      name: data.name,
      slug: data.slug,
      description: data.description,
      managerId: data.managerId || null,
    },
  });
  await prisma.auditLog.create({
    data: { userId: admin.id, action: "admin.team.create", entity: "team", entityId: team.id, metadata: { name: team.name } },
  });
  revalidatePath("/ceo/teams");
  revalidatePath("/admin/teams");
  return team;
}

export async function assignUserToTeam(userId: string, teamId: string | null) {
  const admin = await requireAdmin();
  await prisma.user.update({ where: { id: userId }, data: { teamId } });
  await prisma.auditLog.create({
    data: { userId: admin.id, action: "admin.user.team_change", entity: "user", entityId: userId, metadata: { teamId } },
  });
  revalidatePath("/ceo/teams");
}

export type OffboardPreview = {
  user: { id: string; name: string | null; email: string; active: boolean };
  openTasksCount: number;
  managedTeams: Array<{ id: string; name: string }>;
  lineLinked: boolean;
  jiraLinked: boolean;
  candidates: Array<{ id: string; name: string | null; email: string; role: Role }>;
};

export async function getOffboardPreview(userId: string): Promise<OffboardPreview> {
  await requireAdmin();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      active: true,
      lineUserId: true,
      jiraToken: true,
    },
  });
  if (!user) throw new Error("ไม่พบผู้ใช้");

  const [openTasksCount, managedTeams, candidates] = await Promise.all([
    prisma.task.count({
      where: {
        assigneeId: userId,
        status: { notIn: ["DONE", "CANCELLED"] },
      },
    }),
    prisma.team.findMany({
      where: { managerId: userId },
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: {
        id: { not: userId },
        active: true,
        status: "APPROVED",
      },
      select: { id: true, name: true, email: true, role: true },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
  ]);

  return {
    user: { id: user.id, name: user.name, email: user.email, active: user.active },
    openTasksCount,
    managedTeams,
    lineLinked: !!user.lineUserId,
    jiraLinked: !!user.jiraToken,
    candidates,
  };
}

const offboardSchema = z.object({
  userId: z.string().min(1),
  reassignTasksTo: z.string().min(1).optional().nullable(),
  transferTeamsTo: z.string().min(1).optional().nullable(),
});

export async function offboardUser(input: unknown) {
  const admin = await requireAdmin();
  const { userId, reassignTasksTo, transferTeamsTo } = offboardSchema.parse(input);
  if (userId === admin.id) throw new Error("ไม่สามารถ offboard ตัวเองได้");

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, active: true },
  });
  if (!target) throw new Error("ไม่พบผู้ใช้");
  // Only CEO can offboard another CEO/ADMIN
  if (["CEO", "ADMIN"].includes(target.role) && admin.role !== "CEO") {
    throw new Error("ต้องเป็น CEO เพื่อ offboard บัญชี CEO/ADMIN");
  }

  const [openTasksCount, managedTeamIds] = await Promise.all([
    prisma.task.count({
      where: { assigneeId: userId, status: { notIn: ["DONE", "CANCELLED"] } },
    }),
    prisma.team.findMany({ where: { managerId: userId }, select: { id: true } }),
  ]);

  if (openTasksCount > 0 && !reassignTasksTo) {
    throw new Error(`มีงานค้าง ${openTasksCount} รายการ — เลือกผู้รับโอนงานก่อน`);
  }
  if (managedTeamIds.length > 0 && !transferTeamsTo) {
    throw new Error(`เป็น manager ของ ${managedTeamIds.length} ทีม — เลือกผู้รับโอนทีมก่อน`);
  }

  // Validate transfer targets exist + active
  const transferIds = [reassignTasksTo, transferTeamsTo].filter(
    (id): id is string => !!id && id !== userId,
  );
  if (transferIds.length > 0) {
    const ok = await prisma.user.count({
      where: { id: { in: transferIds }, active: true, status: "APPROVED" },
    });
    if (ok !== new Set(transferIds).size) {
      throw new Error("ผู้รับโอนต้องเป็นพนักงานที่ active");
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    let tasksReassigned = 0;
    let teamsTransferred = 0;

    if (openTasksCount > 0 && reassignTasksTo) {
      const r = await tx.task.updateMany({
        where: { assigneeId: userId, status: { notIn: ["DONE", "CANCELLED"] } },
        data: { assigneeId: reassignTasksTo },
      });
      tasksReassigned = r.count;
    }
    if (managedTeamIds.length > 0 && transferTeamsTo) {
      const r = await tx.team.updateMany({
        where: { managerId: userId },
        data: { managerId: transferTeamsTo },
      });
      teamsTransferred = r.count;
    }

    await tx.user.update({
      where: { id: userId },
      data: {
        active: false,
        lineUserId: null,
        lineLinkCode: null,
        lineLinkedAt: null,
        jiraHost: null,
        jiraEmail: null,
        jiraToken: null,
        jiraLinkedAt: null,
        jiraSyncedAt: null,
      },
    });
    await tx.session.deleteMany({ where: { userId } });

    await tx.auditLog.create({
      data: {
        userId: admin.id,
        action: "admin.user.offboard",
        entity: "user",
        entityId: userId,
        metadata: { tasksReassigned, teamsTransferred, reassignTasksTo, transferTeamsTo },
      },
    });

    return { tasksReassigned, teamsTransferred };
  });

  revalidatePath("/admin/people");
  revalidatePath("/ceo/teams");
  revalidatePath("/", "layout");
  return result;
}

export async function updateUserProfile(userId: string, input: { lineUserId?: string; position?: string; phone?: string; employeeId?: string }) {
  const admin = await requireAdmin();
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.lineUserId !== undefined ? { lineUserId: input.lineUserId || null } : {}),
      ...(input.position !== undefined ? { position: input.position || null } : {}),
      ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
      ...(input.employeeId !== undefined ? { employeeId: input.employeeId || null } : {}),
    },
  });
  await prisma.auditLog.create({
    data: { userId: admin.id, action: "admin.user.profile_update", entity: "user", entityId: userId, metadata: input as any },
  });
  revalidatePath("/ceo/teams");
  revalidatePath(`/ceo/people/${userId}`);
}
