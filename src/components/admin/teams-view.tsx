import { prisma } from "@/lib/prisma";
import { TeamsDirectory } from "@/components/admin/teams-directory";

export async function TeamsView() {
  const [teams, unassignedCount] = await Promise.all([
    prisma.team.findMany({
      include: {
        manager: { select: { id: true, name: true, email: true, image: true } },
        members: {
          select: { id: true, name: true, image: true, active: true, role: true },
          take: 6,
          orderBy: { createdAt: "asc" },
        },
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.count({
      where: { teamId: null, status: "APPROVED", active: true },
    }),
  ]);

  // Fetch task counts per team separately
  const teamIds = teams.map((t) => t.id);
  const taskGroups =
    teamIds.length > 0
      ? await prisma.task.groupBy({
          by: ["teamId", "status"],
          where: { teamId: { in: teamIds } },
          _count: true,
        })
      : [];

  const taskCountsByTeam = new Map<string, { total: number; done: number; inProgress: number }>();
  for (const g of taskGroups) {
    if (!g.teamId) continue;
    const cur = taskCountsByTeam.get(g.teamId) ?? { total: 0, done: 0, inProgress: 0 };
    const count = g._count as unknown as number;
    cur.total += count;
    if (g.status === "DONE") cur.done += count;
    if (g.status === "IN_PROGRESS") cur.inProgress += count;
    taskCountsByTeam.set(g.teamId, cur);
  }

  const serialized = teams.map((t) => {
    const tasks = taskCountsByTeam.get(t.id) ?? { total: 0, done: 0, inProgress: 0 };
    return {
      id: t.id,
      name: t.name,
      slug: t.slug,
      description: t.description,
      createdAt: t.createdAt.toISOString(),
      manager: t.manager,
      members: t.members,
      memberCount: t._count.members,
      tasks,
    };
  });

  return (
    <TeamsDirectory
      teams={serialized}
      unassignedCount={unassignedCount}
    />
  );
}
