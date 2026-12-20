import { auth } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ProjectBoards } from "@/components/projects/project-boards";
import { ProjectPhaseControl } from "@/components/projects/project-phase-control";
import { ProjectShareManager } from "@/components/projects/project-share-manager";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ChevronLeft, Crown, Calendar, Users, Rocket } from "lucide-react";
import { sortSmart } from "@/lib/tasks/tasks";
import { resolveGoLive } from "@/lib/projects/golive";
import { vaultClientView } from "@/lib/vault";
import { formatThaiDate, cn } from "@/lib/utils";
import { MemberAvatarStack } from "@/components/common/member-hover-list";
import { buildAccess, canSeeTab } from "@/lib/projects/caps";
import type { ProjectStatus } from "@prisma/client";

const statusStyle: Record<ProjectStatus, string> = {
  PLANNING: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  ACTIVE: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  PAUSED: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  COMPLETED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
  ARCHIVED: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};

// The active tab is the first path segment after the slug: /projects/<slug>/<tab>.
// `/projects/<slug>` (no segment) = overview. The concrete sibling route
// /projects/<slug>/tasks/[id] takes precedence, so `section` never starts with "tasks".
export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string; section?: string[] }>;
}) {
  const { slug, section } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;
  const isAdmin = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);

  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      owner: { select: { id: true, name: true, image: true, email: true, position: true, department: true, phone: true } },
      members: { select: { id: true, name: true, image: true, email: true, position: true, department: true, phone: true }, orderBy: { name: "asc" } },
      boardManagers: { select: { id: true } },
      boards: { select: { id: true, key: true, label: true, color: true, order: true }, orderBy: { order: "asc" } },
      shares: { where: { revokedAt: null }, orderBy: { createdAt: "desc" }, select: { id: true, token: true, mode: true, label: true } },
      team: { select: { name: true } },
      meetings: {
        orderBy: { startAt: "asc" },
        select: {
          id: true, kind: true, status: true, title: true, startAt: true, endAt: true, link: true, note: true, details: true, summary: true,
          attendees: { select: { id: true, name: true, image: true, email: true } },
          proposedBy: { select: { id: true, name: true } },
          tasks: { select: { id: true, code: true, number: true, title: true, status: true, assignee: { select: { id: true, name: true, image: true } } } },
        },
      },
    },
  });
  if (!project) notFound();

  // Only people added to the project (members/owner) — or admins — can view it.
  const isMember = project.ownerId === userId || project.members.some((m) => m.id === userId);
  if (!isMember && !isAdmin) notFound();

  const rawTasks = await prisma.task.findMany({
    where: { projectId: project.id },
    include: {
      assignee: { select: { id: true, name: true, image: true, position: true } },
      assignees: { select: { id: true, name: true, image: true, position: true }, orderBy: { name: "asc" } },
      _count: { select: { attachments: true, comments: true } },
      attachments: {
        where: { isImage: true },
        select: { id: true, isImage: true, filename: true },
        take: 1,
        orderBy: { createdAt: "asc" },
      },
    },
  });
  const tasks = sortSmart(rawTasks);

  // Vault access trail (who unlocked / revealed / edited, and when).
  const vaultLogs = await prisma.auditLog.findMany({
    where: { entity: "project", entityId: project.id, action: { startsWith: "vault." } },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: { action: true, createdAt: true, metadata: true, user: { select: { name: true } } },
  });
  const vaultLog = vaultLogs.map((l) => ({
    action: l.action,
    user: l.user?.name ?? null,
    at: l.createdAt.toISOString(),
    label: (l.metadata as { label?: string } | null)?.label,
  }));
  const VALID_TABS = new Set(["overview", "summary", "timeline", "team", "note", "meeting", "training", "feedback", "golive", "deploy", ...project.boards.map((b) => b.key)]);
  const seg = section?.[0];
  const initialTab = seg && VALID_TABS.has(seg) ? seg : "overview";
  // /projects/<slug>/note/<sub> → which note sub-tab (own URL per note section)
  const noteSection = seg === "note" ? section?.[1] : undefined;
  // สิทธิ์รายคน + การมองเห็นแท็บ (server-side enforcement ของ tabVisibility — กันเข้าตรง URL)
  const access = buildAccess(project, userId, session.user.role);
  if (!canSeeTab(project, userId, session.user.role, initialTab)) redirect(`/projects/${project.slug}`);
  const canManagePerms = access.canManagePerms;
  // รายชื่อพนักงานทั้งหมด (สำหรับเพิ่มสมาชิกในแท็บ Team) — โหลดเฉพาะคนที่จัดการได้
  const allUsers = canManagePerms
    ? await prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } })
    : [];
  // Manage boards: admins, the owner, or an assigned board manager.
  const canManageBoard = isAdmin || project.ownerId === userId || project.boardManagers.some((m) => m.id === userId);
  const customerReviewers: string[] = (() => {
    try { const a = JSON.parse(project.customerReviewers ?? "[]"); return Array.isArray(a) ? a.filter((x) => typeof x === "string") : []; } catch { return []; }
  })();
  const done = tasks.filter((t) => t.status === "DONE").length;
  const progress = tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0;
  const accent = project.color ?? "#a1a1aa";
  // Go-live tracked by the Go-Live task (see @/lib/projects/golive), not the phase-stamp/endDate.
  const goLive = resolveGoLive({ tasks, endDate: project.endDate, goLiveAt: project.goLiveAt });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/projects" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" /> โปรเจกต์ของฉัน
        </Link>
        {(isMember || isAdmin) && (
          <CreateTaskDialog canDelegate currentUserId={userId} defaultProjectId={project.id} />
        )}
      </div>

      <div className="rounded-xl border border-tint/10 bg-gradient-to-b from-tint/[0.04] to-transparent p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              {project.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={project.logoUrl} alt="" className="size-9 shrink-0 rounded-lg border border-tint/10 object-contain" />
              ) : (
                <span className="size-3 rounded-full" style={{ background: accent }} />
              )}
              <h1 className="truncate text-2xl font-semibold">{project.name}</h1>
              <Badge variant="outline" className={statusStyle[project.status]}>{project.status}</Badge>
            </div>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">{project.slug}</p>
            {project.description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{project.description}</p>}
          </div>
          {project.endDate && (
            <div className="flex flex-col items-end gap-1.5 text-xs">
              <span className="flex items-center gap-1 text-muted-foreground">
                <Calendar className="size-3.5" /> เป้าหมายเสร็จ {formatThaiDate(project.endDate)}
              </span>
              {(() => {
                // Once delivered (Go-live / MA), the deadline countdown no longer applies —
                // show the delivery state instead of "เกินกำหนด".
                if (project.phase === "MA") return <span className="rounded-full border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 font-medium text-violet-700 dark:text-violet-200">ส่งมอบแล้ว · ระยะ MA</span>;
                if (project.phase === "GOLIVE") return <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-200">Go-live แล้ว</span>;
                // eslint-disable-next-line react-hooks/purity -- server component, request-time clock
                const days = Math.ceil((new Date(project.endDate).getTime() - Date.now()) / 86400000);
                const done = project.status === "COMPLETED";
                const cls = done
                  ? "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground"
                  : days < 0
                    ? "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-200"
                    : days <= 7
                      ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-200"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300";
                const label = done
                  ? "เสร็จแล้ว"
                  : days < 0
                    ? `เกินกำหนด ${Math.abs(days)} วัน`
                    : days === 0
                      ? "ครบกำหนดวันนี้"
                      : `เหลือ ${days} วัน`;
                return <span className={`rounded-full border px-2 py-0.5 font-medium ${cls}`}>{label}</span>;
              })()}
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <ProjectPhaseControl projectId={project.id} phase={project.phase} canEdit={isMember || isAdmin} />
          {goLive.isLive && goLive.actual ? (() => {
            const variance = goLive.varianceDays;
            const late = variance !== null && variance > 0;
            return (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Rocket className="size-3.5 text-emerald-600 dark:text-emerald-300" /> Go-live สำเร็จ {formatThaiDate(goLive.actual!)}
                {variance !== null && (
                  <span className={cn(
                    "rounded-full border px-1.5 py-0.5 text-[11px] font-medium",
                    late ? "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-200"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
                  )}>
                    {late ? `ช้ากว่าเป้า ${variance} วัน` : variance === 0 ? "ตรงเป้า" : `เร็วกว่าเป้า ${Math.abs(variance)} วัน`}
                  </span>
                )}
              </span>
            );
          })() : goLive.target ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Rocket className="size-3.5 text-emerald-600 dark:text-emerald-300" /> กำหนด Go-live {formatThaiDate(goLive.target)}
            </span>
          ) : null}
          {(isMember || isAdmin) && <ProjectShareManager projectId={project.id} slug={project.slug} shares={project.shares} reviewers={customerReviewers} />}
        </div>

        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">ความคืบหน้า</span>
            <span className="font-semibold tabular-nums">{progress}% · {done}/{tasks.length} งาน</span>
          </div>
          <Progress value={progress} className="h-1.5" />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          {project.owner && (
            <span className="flex items-center gap-1.5">
              <Crown className="size-3.5 text-amber-600 dark:text-amber-300" />
              <Avatar className="size-5">
                {project.owner.image && <AvatarImage src={project.owner.image} />}
                <AvatarFallback className="bg-muted text-[9px]">{project.owner.name?.[0] ?? "?"}</AvatarFallback>
              </Avatar>
              {project.owner.name ?? "—"}
            </span>
          )}
          {project.team && <span>· ทีม {project.team.name}</span>}
          <span className="flex items-center gap-1.5">
            <Users className="size-3.5" /> ผู้เกี่ยวข้อง {project.members.length}
          </span>
          <MemberAvatarStack members={project.members} max={16} />
        </div>
      </div>

      <ProjectBoards
        slug={project.slug}
        tasks={tasks}
        initialTab={initialTab}
        noteSection={noteSection}
        projectId={project.id}
        notes={project.notes}
        feedback={project.feedback}
        feedbackLog={project.feedbackLog}
        golive={project.golive}
        deploys={project.deploys}
        endDate={project.endDate ? project.endDate.toISOString() : null}
        projectStatus={project.status}
        meetings={project.meetings
          .filter((m) => m.kind !== "training")
          .map((m) => ({
            id: m.id,
            status: m.status,
            title: m.title,
            startAt: m.startAt.toISOString(),
            endAt: m.endAt ? m.endAt.toISOString() : null,
            link: m.link,
            note: m.note,
            details: m.details,
            summary: m.summary,
            proposedBy: m.proposedBy,
            attendees: m.attendees,
            tasks: m.tasks,
          }))}
        trainings={project.meetings
          .filter((m) => m.kind === "training")
          .map((m) => ({
            id: m.id,
            status: m.status,
            title: m.title,
            startAt: m.startAt.toISOString(),
            endAt: m.endAt ? m.endAt.toISOString() : null,
            link: m.link,
            note: m.note,
            details: m.details,
            summary: m.summary,
            proposedBy: m.proposedBy,
            attendees: m.attendees,
            tasks: m.tasks,
          }))}
        canEditProject={isMember || isAdmin}
        members={(() => {
          const map = new Map<string, { id: string; name: string | null; image: string | null; email: string | null; position?: string | null; department?: string | null; phone?: string | null }>();
          if (project.owner) map.set(project.owner.id, project.owner);
          for (const m of project.members) map.set(m.id, m);
          return [...map.values()];
        })()}
        currentUserId={userId}
        canOverride={isAdmin || project.ownerId === userId}
        vault={{ ...vaultClientView(project.vault), log: vaultLog }}
        boardConfig={project.boardConfig}
        boards={project.boards}
        canManageBoard={canManageBoard}
        tabVisibility={project.tabVisibility}
        canSeeAllTabs={isAdmin || project.ownerId === userId}
        canManagePerms={canManagePerms}
        memberPerms={project.memberPerms}
        teamMeta={project.teamMeta}
        ownerId={project.ownerId}
        boardManagerIds={project.boardManagers.map((m) => m.id)}
        allUsers={allUsers}
        customerReviewers={customerReviewers}
      />
    </div>
  );
}
