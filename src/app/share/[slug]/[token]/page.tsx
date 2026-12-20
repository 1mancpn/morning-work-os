import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ShareBoard, type ShareTask, type ShareBoardCol, type ShareLinkItem } from "@/components/share/share-board";
import { ShareTaskView } from "@/components/share/share-task-view";
import { resolveBoardColumns } from "@/lib/projects/boards";
import { sysInfoPublic } from "@/lib/projects/share-system-info";

export const dynamic = "force-dynamic";

// URL is /share/<slug>/<token>. The <slug> is cosmetic (readability/branding) —
// the share is always resolved by <token>, so any slug still opens the link.

// Normalize Task.links (Json) into a flat {label,url}[] — tolerates string[] or object[].
function normalizeLinks(links: unknown): ShareLinkItem[] {
  if (!Array.isArray(links)) return [];
  const out: ShareLinkItem[] = [];
  for (const l of links) {
    if (typeof l === "string") out.push({ label: null, url: l });
    else if (l && typeof l === "object") {
      const o = l as Record<string, unknown>;
      const url = typeof o.url === "string" ? o.url : typeof o.href === "string" ? o.href : null;
      if (url) out.push({ label: typeof o.label === "string" ? o.label : typeof o.title === "string" ? o.title : null, url });
    }
  }
  return out;
}

const taskSelect = {
  id: true,
  code: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  board: true,
  dueDate: true,
  createdAt: true,
  startedAt: true,
  completedAt: true,
  customerReview: true,
  customerReviewAt: true,
  customerReviewBy: true,
  uatUrl: true,
  reviewItems: { orderBy: { order: "asc" as const }, select: { id: true, label: true, status: true, note: true } },
  assigneeId: true,
  assignee: { select: { name: true, image: true } },
  assignees: { select: { id: true, name: true, image: true }, orderBy: { name: "asc" as const } },
  comments: {
    orderBy: { remoteCreatedAt: "asc" as const },
    select: {
      id: true, authorName: true, authorEmail: true, authorImage: true, body: true, remoteCreatedAt: true,
      attachments: { select: { id: true, filename: true, isImage: true } },
    },
  },
} as const;

type AttRow = { id: string; filename: string; isImage: boolean };
type TaskRow = {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  board: string | null;
  dueDate: Date | null;
  createdAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  customerReview: string | null;
  customerReviewAt: Date | null;
  customerReviewBy: string | null;
  uatUrl: string | null;
  reviewItems: { id: string; label: string; status: string; note: string | null }[];
  assigneeId: string | null;
  assignee: { name: string | null; image: string | null } | null;
  assignees: { id: string; name: string | null; image: string | null }[];
  comments: { id: string; authorName: string | null; authorEmail: string | null; authorImage: string | null; body: string; remoteCreatedAt: Date | null; attachments: AttRow[] }[];
};

type LiveAuthor = { name: string | null; image: string | null };

// Stored comment author photos are a stale snapshot (often an expired Google URL that
// no longer loads). Resolve each commenter's CURRENT avatar from the User table by email
// — same as the in-app comment list — so photos render reliably via /api/avatar.
async function buildAuthorMap(tasks: TaskRow[]): Promise<Map<string, LiveAuthor>> {
  const emails = Array.from(new Set(tasks.flatMap((t) => t.comments.map((c) => c.authorEmail).filter((e): e is string => !!e))));
  if (emails.length === 0) return new Map();
  const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { email: true, name: true, image: true } });
  return new Map(users.map((u) => [u.email, { name: u.name, image: u.image }]));
}

function toShareTask(t: TaskRow, authorMap?: Map<string, LiveAuthor>): ShareTask {
  return {
    id: t.id,
    code: t.code,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    board: t.board,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    createdAt: t.createdAt ? t.createdAt.toISOString() : null,
    startedAt: t.startedAt ? t.startedAt.toISOString() : null,
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    // Customer share does not expose internal staff assignees (see assigneeNames/People below).
    assigneeName: null,
    assigneeImage: null,
    customerReview: t.customerReview,
    customerReviewAt: t.customerReviewAt ? t.customerReviewAt.toISOString() : null,
    customerReviewBy: t.customerReviewBy,
    uatUrl: t.uatUrl,
    // Internal staff assignees are not shown to customers on the share board.
    assigneeNames: [],
    assigneePeople: [],
    reviewItems: t.reviewItems.map((r) => ({ id: r.id, label: r.label, status: r.status, note: r.note })),
    comments: t.comments.map((c) => {
      const live = c.authorEmail ? authorMap?.get(c.authorEmail) : undefined;
      return {
        id: c.id,
        authorName: live?.name ?? c.authorName,
        authorImage: live?.image ?? c.authorImage,
        body: c.body,
        createdAt: (c.remoteCreatedAt ?? new Date()).toISOString(),
        attachments: c.attachments.map((a) => ({ id: a.id, filename: a.filename, isImage: a.isImage })),
      };
    }),
  };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { token } = await params;
  const share = await prisma.projectShare.findUnique({
    where: { token },
    select: { revokedAt: true, taskId: true, task: { select: { title: true } }, project: { select: { name: true } } },
  });
  if (!share || share.revokedAt) return { title: "ลิงก์ใช้ไม่ได้ · Morning" };
  const title = share.taskId && share.task ? `${share.task.title} · แชร์การ์ด` : `${share.project.name} · แชร์ความคืบหน้า`;
  return { title, robots: { index: false, follow: false } };
}

export default async function SharePage({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { token } = await params;

  const share = await prisma.projectShare.findUnique({
    where: { token },
    select: { mode: true, revokedAt: true, label: true, taskId: true, projectId: true },
  });
  if (!share || share.revokedAt) notFound();
  const canEdit = share.mode === "EDIT";

  // Single-card share — render just that one task, with full detail.
  if (share.taskId) {
    const t = await prisma.task.findUnique({
      where: { id: share.taskId },
      select: {
        ...taskSelect,
        code: true,
        stage: true,
        tags: true,
        links: true,
        createdAt: true,
        startedAt: true,
        completedAt: true,
        assigneeId: true,
        assignees: { select: { id: true, name: true, image: true }, orderBy: { name: "asc" } },
        creator: { select: { name: true, image: true } },
        attachments: { where: { commentId: null }, select: { id: true, filename: true, isImage: true }, orderBy: { createdAt: "asc" } },
        subtasks: { select: { id: true, title: true, status: true }, orderBy: { createdAt: "asc" } },
        project: { select: { name: true, color: true, logoUrl: true, boardConfig: true, boards: { select: { key: true, label: true } } } },
      },
    });
    if (!t) notFound();

    const boardLabel = t.board ? t.project?.boards.find((b) => b.key === t.board)?.label ?? t.board : null;
    const stageLabel = t.board && t.stage
      ? resolveBoardColumns(t.project?.boardConfig, t.board).find((c) => c.id === t.stage)?.label ?? null
      : null;

    const authorMap = await buildAuthorMap([t as TaskRow]);
    const detailedTask: ShareTask = {
      ...toShareTask(t as TaskRow, authorMap),
      code: t.code,
      boardLabel,
      stageLabel,
      creatorName: t.creator?.name ?? null,
      creatorImage: t.creator?.image ?? null,
      // Internal staff assignees are not shown to customers.
      assigneePeople: [],
      createdAt: t.createdAt ? t.createdAt.toISOString() : null,
      startedAt: t.startedAt ? t.startedAt.toISOString() : null,
      completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      tags: t.tags ?? [],
      links: normalizeLinks(t.links),
      attachments: t.attachments.map((a) => ({ id: a.id, filename: a.filename, isImage: a.isImage })),
      subtasks: t.subtasks.map((s) => ({ id: s.id, title: s.title, status: s.status })),
    };

    return (
      <ShareTaskView
        token={token}
        canEdit={canEdit}
        fetchedAt={new Date().toISOString()}
        projectName={t.project?.name ?? ""}
        projectColor={t.project?.color ?? null}
        projectLogo={t.project?.logoUrl ?? null}
        task={detailedTask}
      />
    );
  }

  // Whole-board share.
  const p = await prisma.project.findUnique({
    where: { id: share.projectId },
    select: {
      name: true,
      description: true,
      color: true,
      logoUrl: true,
      status: true,
      phase: true,
      endDate: true,
      goLiveAt: true,
      customerReviewers: true,
      shareSystemInfo: true,
      boards: { orderBy: { order: "asc" }, select: { key: true, label: true, color: true } },
      tasks: { where: { parentId: null }, orderBy: [{ status: "asc" }, { updatedAt: "desc" }], select: taskSelect },
    },
  });
  if (!p) notFound();

  const reviewers: string[] = (() => {
    try { const a = JSON.parse(p.customerReviewers ?? "[]"); return Array.isArray(a) ? a.filter((x) => typeof x === "string") : []; } catch { return []; }
  })();
  const cols: ShareBoardCol[] = p.boards.map((b) => ({ key: b.key, label: b.label, color: b.color }));
  const authorMap = await buildAuthorMap(p.tasks as TaskRow[]);
  const tasks: ShareTask[] = (p.tasks as TaskRow[]).map((t) => toShareTask(t, authorMap));

  return (
    <ShareBoard
      token={token}
      canEdit={canEdit}
      fetchedAt={new Date().toISOString()}
      project={{
        name: p.name,
        description: p.description,
        color: p.color,
        logoUrl: p.logoUrl,
        status: p.status,
        phase: p.phase,
        endDate: p.endDate ? p.endDate.toISOString() : null,
        goLiveAt: p.goLiveAt ? p.goLiveAt.toISOString() : null,
        label: share.label,
      }}
      cols={cols}
      tasks={tasks}
      reviewers={reviewers}
      systemInfo={sysInfoPublic(p.shareSystemInfo)}
    />
  );
}
