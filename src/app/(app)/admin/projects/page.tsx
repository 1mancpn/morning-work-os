import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { getProjectsOverview } from "@/lib/projects/projects";
import { ProjectOverviewCard } from "@/components/projects/project-overview-card";
import { CreateProjectDialog } from "@/components/admin/create-project-dialog";
import { ProjectMembersDialog } from "@/components/admin/project-members-dialog";
import { ProjectLogoDialog } from "@/components/admin/project-logo-dialog";
import { BoardManagersDialog } from "@/components/admin/board-managers-dialog";
import { FolderKanban } from "lucide-react";

export default async function AdminProjectsPage() {
  const session = await auth();
  if (!["CEO", "ADMIN", "MANAGER"].includes(session!.user.role)) redirect("/dashboard");

  const [projects, teams, users, managerRows] = await Promise.all([
    getProjectsOverview(),
    prisma.team.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.user.findMany({
      where: { active: true, status: "APPROVED" },
      select: { id: true, name: true, email: true, image: true },
      orderBy: { name: "asc" },
    }),
    prisma.project.findMany({ select: { id: true, boardManagers: { select: { id: true } } } }),
  ]);
  const boardManagerIds = new Map(managerRows.map((p) => [p.id, p.boardManagers.map((m) => m.id)]));

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="rocket"
        title="โปรเจกต์"
        description={`${projects.length} โปรเจกต์ที่กำลังดำเนินการ`}
        actions={<CreateProjectDialog teams={teams} users={users} />}
      />

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
          <FolderKanban className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">ยังไม่มีโปรเจกต์ — สร้างโปรเจกต์แรกเพื่อติดตามภาพรวม</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <div key={p.id} className="flex h-full flex-col gap-1.5">
              <div className="flex-1">
                <ProjectOverviewCard {...p} />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <ProjectMembersDialog
                  projectId={p.id}
                  projectName={p.name}
                  users={users}
                  currentMemberIds={p.members.map((m) => m.id)}
                />
                <BoardManagersDialog
                  projectId={p.id}
                  projectName={p.name}
                  users={users}
                  currentManagerIds={boardManagerIds.get(p.id) ?? []}
                />
                <ProjectLogoDialog projectId={p.id} projectName={p.name} logoUrl={p.logoUrl} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
