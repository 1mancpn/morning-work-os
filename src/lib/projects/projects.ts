import { prisma } from "@/lib/prisma";
import { Prisma, TaskSource, type ProjectStatus } from "@prisma/client";
import { resolveGoLive } from "@/lib/projects/golive";

const ACTIVE_STATUSES: ProjectStatus[] = ["PLANNING", "ACTIVE", "PAUSED"];

// Jira integration disabled — the global Prisma read filter does NOT apply to
// nested relation loads (project.include.tasks), so exclude Jira tasks here
// explicitly to keep project stats consistent with the rest of the app.
const taskInclude = {
  where: { source: { not: TaskSource.JIRA } },
  select: { status: true, priority: true, dueDate: true, assigneeId: true, assignees: { select: { id: true } } },
} as const;

const overviewInclude = {
  team: { select: { name: true } },
  owner: { select: { id: true, name: true, image: true, position: true } },
  members: { select: { id: true, name: true, image: true, position: true }, orderBy: { name: "asc" } },
  tasks: taskInclude,
} satisfies Prisma.ProjectInclude;

type Member = { id: string; name: string | null; image: string | null; position?: string | null };
type TaskStat = { status: string; dueDate: Date | null; assigneeId: string | null; assignees: { id: string }[] };

type ProjectRow = {
  id: string;
  name: string;
  slug: string;
  status: ProjectStatus;
  color: string | null;
  logoUrl: string | null;
  description: string | null;
  ownerId: string | null;
  phase: string;
  team: { name: string } | null;
  owner: Member | null;
  members: Member[];
  endDate: Date | null;
  tasks: TaskStat[];
};

function toOverview(p: ProjectRow) {
  const now = new Date();
  const total = p.tasks.length;
  const done = p.tasks.filter((t) => t.status === "DONE").length;
  const inProgress = p.tasks.filter((t) => t.status === "IN_PROGRESS").length;
  const blocked = p.tasks.filter((t) => t.status === "BLOCKED").length;
  const cancelled = p.tasks.filter((t) => t.status === "CANCELLED").length;
  const todo = p.tasks.filter((t) => t.status === "TODO").length;
  // overdue is a CROSS-CUTTING flag (an overdue task is also todo/in-progress),
  // so it must never be summed with the status buckets above.
  const overdue = p.tasks.filter(
    (t) => t.status !== "DONE" && t.status !== "CANCELLED" && t.dueDate && t.dueDate < now,
  ).length;
  // % counts done out of work that still counts (exclude cancelled).
  const active = total - cancelled;
  const progress = active > 0 ? Math.round((done / active) * 100) : 0;
  // คนที่มีงานจริงในโปรเจกต์ = ผู้รับผิดชอบหลัก + ผู้รับผิดชอบร่วมทุกคน
  const contributors = new Set(
    p.tasks.flatMap((t) => [t.assigneeId, ...t.assignees.map((a) => a.id)]).filter(Boolean),
  ).size;
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    status: p.status,
    phase: p.phase,
    color: p.color,
    logoUrl: p.logoUrl,
    description: p.description,
    team: p.team,
    owner: p.owner,
    members: p.members,
    endDate: p.endDate,
    stats: { total, done, inProgress, blocked, cancelled, todo, overdue, progress, contributors },
  };
}

export async function getProjectsOverview() {
  const projects = await prisma.project.findMany({
    where: { status: { in: ACTIVE_STATUSES } },
    include: overviewInclude,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });
  return projects.map(toOverview);
}

// Projects the given user has been added to (a member) OR owns. "เห็นเฉพาะที่
// ได้รับเข้าร่วมโปรเจกต์" — membership is what gates personal visibility.
function myProjectsWhere(userId: string) {
  return {
    status: { in: ACTIVE_STATUSES },
    OR: [{ ownerId: userId }, { members: { some: { id: userId } } }],
  };
}

export async function getMyProjects(userId: string) {
  const projects = await prisma.project.findMany({
    where: myProjectsWhere(userId),
    include: overviewInclude,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  return projects.map((p) => ({
    ...toOverview(p),
    myTasks: p.tasks.filter((t) => t.assigneeId === userId).length,
    owned: p.ownerId === userId,
  }));
}

// Portfolio-level delivery stats across ALL of a user's projects (any status —
// delivered ones are often COMPLETED, so we don't filter by ACTIVE_STATUSES here).
// "on-time" = reached Go-live on or before the target endDate.
export async function getGoLiveStats(userId: string) {
  const rows = await prisma.project.findMany({
    where: { OR: [{ ownerId: userId }, { members: { some: { id: userId } } }] },
    select: {
      phase: true,
      goLiveAt: true,
      endDate: true,
      // Only the Go-Live milestone tasks — narrow in the DB, then resolve() picks the final one.
      tasks: {
        where: { OR: [{ title: { contains: "Go-Live", mode: "insensitive" } }, { title: { contains: "golive", mode: "insensitive" } }, { title: { contains: "ส่งมอบ" } }] },
        select: { title: true, dueDate: true, status: true, completedAt: true },
      },
    },
  });

  // Go-live tracked by the Go-Live task (see @/lib/projects/golive), falling back to the phase-stamp.
  const resolved = rows.map((r) => resolveGoLive({ tasks: r.tasks, endDate: r.endDate, goLiveAt: r.goLiveAt }));
  const delivered = resolved.filter((g) => g.isLive);
  const withTarget = delivered.filter((g) => g.varianceDays !== null);
  const variances = withTarget.map((g) => g.varianceDays!);
  const onTime = variances.filter((v) => v <= 0).length;
  const late = variances.filter((v) => v > 0);
  const avgLateDays = late.length ? Math.round(late.reduce((s, v) => s + v, 0) / late.length) : 0;

  return {
    total: rows.length,
    inDev: rows.filter((r) => r.phase === "DEV").length,
    inMa: rows.filter((r) => r.phase === "MA").length,
    delivered: delivered.length,
    rated: withTarget.length, // delivered AND had a target date to judge against
    onTime,
    late: late.length,
    onTimePct: withTarget.length ? Math.round((onTime / withTarget.length) * 100) : null,
    avgLateDays,
  };
}

// Lightweight list for the sidebar submenu — just enough to render links,
// including each project's (dynamic) boards for the per-project board sub-links.
export async function getMyProjectLinks(userId: string) {
  const projects = await prisma.project.findMany({
    where: myProjectsWhere(userId),
    select: {
      id: true, slug: true, name: true, color: true, logoUrl: true,
      boards: { select: { key: true, label: true }, orderBy: { order: "asc" } },
    },
    orderBy: [{ status: "asc" }, { name: "asc" }],
  });
  return projects;
}
