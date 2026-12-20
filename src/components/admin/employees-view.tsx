import { prisma } from "@/lib/prisma";
import { EmployeesDirectory } from "@/components/admin/employees-directory";

export async function EmployeesView({ currentUserId }: { currentUserId: string }) {
  const [users, teams, departments] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ active: "desc" }, { role: "asc" }, { createdAt: "desc" }],
      include: {
        team: { select: { id: true, name: true } },
        _count: {
          select: {
            tasks: { where: { status: "DONE", source: { not: "JIRA" } } },
            checkIns: true,
          },
        },
      },
    }),
    prisma.team.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.department.findMany({
      where: { active: true },
      orderBy: { order: "asc" },
      select: { name: true },
    }),
  ]);

  // Serialize dates for client component
  const serialized = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image,
    role: u.role,
    status: u.status,
    position: u.position,
    department: u.department,
    phone: u.phone,
    employeeId: u.employeeId,
    startDate: u.startDate?.toISOString() ?? null,
    birthday: u.birthday?.toISOString() ?? null,
    lineLinked: !!u.lineUserId,
    active: u.active,
    approvalRequestedAt: u.approvalRequestedAt?.toISOString() ?? null,
    approvedAt: u.approvedAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
    team: u.team,
    tasksDone: u._count.tasks,
    checkIns: u._count.checkIns,
  }));

  return (
    <EmployeesDirectory
      users={serialized}
      teams={teams}
      departments={departments.map((d) => d.name)}
      currentUserId={currentUserId}
    />
  );
}
