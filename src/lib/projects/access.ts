import { prisma } from "@/lib/prisma";
import { buildAccess, type ProjectAccess } from "@/lib/projects/caps";

// Server-side helpers (use prisma). Pure helpers + constants live in project-caps.ts
// and are re-exported here for convenience of server consumers.
export * from "@/lib/projects/caps";

// โหลดสิทธิ์ของ user ในโปรเจกต์ (ใช้ใน server action ที่ยังไม่มีข้อมูลโปรเจกต์ในมือ)
export async function getProjectAccess(projectId: string, userId: string, role?: string | null): Promise<ProjectAccess | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { ownerId: true, memberPerms: true, tabVisibility: true, members: { select: { id: true } }, boardManagers: { select: { id: true } } },
  });
  if (!project) return null;
  return buildAccess(project, userId, role);
}
