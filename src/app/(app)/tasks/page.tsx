import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { TasksView } from "@/components/tasks/tasks-view";
import { sortSmart, myTasksWhere } from "@/lib/tasks/tasks";

export default async function TasksPage() {
  const session = await auth();
  const userId = session!.user.id;

  const [rawTasks, projects] = await Promise.all([
    prisma.task.findMany({
      where: myTasksWhere(userId),
      include: {
        _count: { select: { attachments: true, comments: true } },
        attachments: { where: { isImage: true }, select: { id: true, isImage: true, filename: true }, take: 1, orderBy: { createdAt: "asc" } },
        project: { select: { slug: true } },
      },
    }),
    prisma.project.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, color: true, slug: true } }),
  ]);
  const tasks = sortSmart(rawTasks);

  return (
    <div className="space-y-4">
      <PageHeader
        title="งานของฉัน"
        description="จัดการงานทั้งหมดของคุณ"
        actions={<CreateTaskDialog canDelegate currentUserId={session!.user.id} />}
      />
      <TasksView tasks={tasks} projects={projects} viewerId={userId} canManage={["CEO", "ADMIN", "MANAGER"].includes(session!.user.role)} />
    </div>
  );
}
