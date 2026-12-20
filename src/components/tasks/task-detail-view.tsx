import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TaskStatusControls } from "@/components/tasks/task-status-controls";
import { DeleteTaskButton } from "@/components/tasks/delete-task-button";
import { TaskAttachmentGallery } from "@/components/tasks/task-attachment-gallery";
import {
  TaskAttachmentUpload,
  DeletableAttachmentList,
} from "@/components/tasks/task-attachment-upload";
import { TaskCommentSection, type CommentData } from "@/components/tasks/task-comment-section";
import { TaskActivity, type HistoryItem, type WorklogItem } from "@/components/tasks/task-activity";
import { TaskBoardSelect } from "@/components/tasks/task-board-select";
import { TaskDescriptionEditor } from "@/components/tasks/task-description-editor";
import { TaskTitleEditor } from "@/components/tasks/task-title-editor";
import { TaskReviewPanel } from "@/components/tasks/task-review-panel";
import { BackButton } from "@/components/layout/back-button";
import { Panel, Field } from "@/components/common/detail-ui";
import { TaskAssigneesEditor } from "@/components/tasks/task-assignees-editor";
import { TaskShareButton } from "@/components/tasks/task-share-button";
import { TaskBugList } from "@/components/tasks/task-bug-list";
import { TaskTabs } from "@/components/tasks/task-tabs";
import { TaskStageSelect } from "@/components/tasks/task-stage-select";
import { TaskDueEditor } from "@/components/tasks/task-due-editor";
import { TaskPrioritySelect } from "@/components/tasks/task-priority-select";
import { Clock, LayoutGrid, MessageSquareText, Tag } from "lucide-react";
import { PriorityIcon } from "@/components/tasks/priority-icon";
import { formatThaiDateShort, formatTime, cn } from "@/lib/utils";
import { STAGE_COLOR, resolveBoardColumns } from "@/lib/projects/boards";
import { getProjectAccess } from "@/lib/projects/access";
import { isTaskAssignee } from "@/lib/tasks/tasks";
import { isHrEmail } from "@/lib/site-config";

// Shared task-detail body rendered by BOTH routes:
//   /projects/<slug>/tasks/<id>  → fromSlug = <slug>  (canonical for project tasks)
//   /tasks/<id>                  → fromSlug = null     (canonical for project-less tasks;
//                                  redirects project tasks to their /projects/<slug> URL,
//                                  which keeps slug-less notification deep links working)
export async function TaskDetailView({ id, fromSlug }: { id: string; fromSlug: string | null }) {
  // server component — request-time clock is fine here (not a client render)
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now();
  const session = await auth();
  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      assignee: { select: { id: true, name: true, email: true, image: true } },
      assignees: { select: { id: true, name: true, image: true, email: true }, orderBy: { name: "asc" } },
      creator: { select: { id: true, name: true, image: true } },
      team: true,
      project: {
        select: {
          id: true,
          name: true,
          slug: true,
          color: true,
          logoUrl: true,
          boardConfig: true,
          feedbackLog: true,
          boards: { select: { key: true, label: true, color: true }, orderBy: { order: "asc" } },
          members: { select: { id: true, name: true, email: true, image: true }, orderBy: { name: "asc" } },
        },
      },
      attachments: { where: { commentId: null }, orderBy: { createdAt: "asc" } },
      reviewItems: { orderBy: { order: "asc" }, select: { id: true, label: true, status: true, note: true, reviewedBy: true, reviewedAt: true } },
      shares: { where: { revokedAt: null }, orderBy: { createdAt: "desc" }, select: { id: true, token: true, mode: true, label: true } },
      comments: {
        orderBy: { remoteCreatedAt: "asc" },
        include: { attachments: { select: { id: true, filename: true, isImage: true } } },
      },
    },
  });

  if (!task) notFound();
  // Jira integration disabled — legacy Jira-synced tasks are hidden everywhere,
  // so block direct-by-id access to them too (findUnique bypasses the global filter).
  if (task.source === "JIRA") notFound();

  // Canonicalize the URL: a project task always lives under its project; a project-less
  // task always lives at /tasks/<id>. (On /tasks/<id> this is a client-side soft
  // redirect because the /tasks segment has a loading.tsx Suspense boundary.)
  if (task.projectId && task.project?.slug) {
    if (fromSlug !== task.project.slug) redirect(`/projects/${task.project.slug}/tasks/${id}`);
  } else if (fromSlug !== null) {
    redirect(`/tasks/${id}`);
  }

  const uid = session!.user.id;
  const isAdmin = ["CEO", "ADMIN", "MANAGER"].includes(session!.user.role);
  const isAssignee = isTaskAssignee(task, uid); // primary OR co-assignee
  const isProjMember = !!task.project?.members?.some((m) => m.id === uid);
  // ดูการ์ดได้ถ้า: เป็นผู้รับผิดชอบ (primary/co), ผู้สร้าง, สมาชิกโปรเจกต์ หรือ admin
  if (!isAssignee && task.creator?.id !== uid && !isProjMember && !isAdmin) {
    redirect("/tasks");
  }
  // สิทธิ์ในโปรเจกต์ — ดึงครั้งเดียว ใช้ทั้ง edit/delete
  const access = !isAdmin && task.projectId ? await getProjectAccess(task.projectId, uid, session!.user.role) : null;
  const canSeePerson = ["CEO", "ADMIN"].includes(session!.user.role);
  // แก้ได้ถ้า: เป็นผู้รับผิดชอบเอง, admin, หรือสมาชิกโปรเจกต์ที่มี cap task.edit (ตรงกับ canActOnTask ฝั่ง server)
  const canEditTask = isAssignee || isAdmin || !!access?.caps.has("task.edit");
  // ลบได้ถ้า: admin หรือสมาชิกที่มี task.delete (ไม่ใช่แค่ assignee)
  const canDeleteTask = isAdmin || !!access?.caps.has("task.delete");
  // Sharing mirrors the server-side check (assertCanManage): admin/manager, project
  // owner/member, or the assignee. Only meaningful for tasks that live in a project.
  const canShare =
    !!task.projectId &&
    (canEditTask || (task.project?.members?.some((m) => m.id === session!.user.id) ?? false));
  const isOverdue =
    !!task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "DONE" && task.status !== "CANCELLED";

  // Customer-feedback entries (from the project's feedback log) that link to THIS task —
  // so the connection made on the feedback board is visible from the card too.
  const linkedFeedback: { id: string; date: string; text: string }[] = (() => {
    if (!task.project?.feedbackLog) return [];
    try {
      const arr = JSON.parse(task.project.feedbackLog);
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((e) => e && Array.isArray(e.linkedTaskIds) && e.linkedTaskIds.includes(task.id))
        .map((e) => ({ id: String(e.id ?? ""), date: typeof e.date === "string" ? e.date : "", text: typeof e.text === "string" ? e.text : "" }))
        .filter((e) => e.text);
    } catch { return []; }
  })();

  // ALL feedback entries of the project — options for linking a bug to its source feedback.
  const feedbackOptions: { id: string; date: string; text: string }[] = (() => {
    if (!task.project?.feedbackLog) return [];
    try {
      const arr = JSON.parse(task.project.feedbackLog);
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((e) => e && typeof e.id === "string" && typeof e.text === "string" && e.text.trim())
        .map((e) => ({ id: e.id, date: typeof e.date === "string" ? e.date : "", text: e.text }));
    } catch { return []; }
  })();

  // Per-card bug list (JSON) — each bug optionally links to a feedback entry.
  const bugList: { id: string; title: string; status: "open" | "fixed"; feedbackId?: string | null; createdAt: string }[] = (() => {
    if (!task.bugs) return [];
    try {
      const arr = JSON.parse(task.bugs);
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((b) => b && typeof b.id === "string")
        .map((b) => ({ id: b.id, title: typeof b.title === "string" ? b.title : "", status: b.status === "fixed" ? "fixed" : "open", feedbackId: typeof b.feedbackId === "string" ? b.feedbackId : null, createdAt: typeof b.createdAt === "string" ? b.createdAt : new Date().toISOString() }));
    } catch { return []; }
  })();

  // Refresh stored authorName/authorImage on display from the current User row
  // for MANUAL comments, so renames propagate to old comments. JIRA-sourced
  // comments keep whatever the integration captured.
  const manualEmails = Array.from(
    new Set(
      task.comments
        .filter((c) => c.source === "MANUAL" && c.authorEmail)
        .map((c) => c.authorEmail as string),
    ),
  );
  const authorsByEmail = manualEmails.length
    ? new Map(
        (
          await prisma.user.findMany({
            where: { email: { in: manualEmails } },
            select: { email: true, name: true, image: true },
          })
        ).map((u) => [u.email, u]),
      )
    : new Map<string, { email: string; name: string | null; image: string | null }>();

  const commentData: CommentData[] = task.comments
    // Customer (share-link) comments live ONLY in the review panel, not the team
    // comment thread / activity feed. Guest comments have no employee email.
    .filter((c) => !(c.source === "MANUAL" && !c.authorEmail))
    .map((c) => {
    const live = c.authorEmail ? authorsByEmail.get(c.authorEmail) : null;
    return {
      id: c.id,
      parentId: c.parentId,
      source: c.source,
      authorName: live?.name ?? c.authorName,
      authorEmail: c.authorEmail,
      authorImage: live?.image ?? c.authorImage,
      body: c.body,
      remoteCreatedAt: c.remoteCreatedAt.toISOString(),
      remoteUpdatedAt: c.remoteUpdatedAt ? c.remoteUpdatedAt.toISOString() : null,
      canEdit: c.source === "MANUAL" && c.authorEmail === session!.user.email,
      canDelete:
        c.source === "MANUAL" &&
        (c.authorEmail === session!.user.email ||
          ["CEO", "ADMIN"].includes(session!.user.role) ||
          isHrEmail(session!.user.email)),
      attachments: c.attachments.map((a) => ({ id: a.id, filename: a.filename, isImage: a.isImage })),
    };
  });

  // Notes the CUSTOMER left via the share link (guest comments have no employee email).
  // Surfaced in the review panel so the team sees the customer's feedback next to the verdict.
  const customerNotes = task.comments
    .filter((c) => c.source === "MANUAL" && !c.authorEmail)
    .map((c) => ({ id: c.id, authorName: c.authorName, body: c.body, createdAt: c.remoteCreatedAt.toISOString() }));

  // Activity: history (audit log) + work log
  const [auditLogs, worklogRows] = await Promise.all([
    prisma.auditLog.findMany({ where: { entity: "task", entityId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.taskWorklog.findMany({
      where: { taskId: id },
      orderBy: { loggedAt: "desc" },
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);
  const auditUserIds = [...new Set(auditLogs.map((a) => a.userId).filter(Boolean) as string[])];
  const auditUsers = auditUserIds.length
    ? await prisma.user.findMany({ where: { id: { in: auditUserIds } }, select: { id: true, name: true, email: true } })
    : [];
  const auName = new Map(auditUsers.map((u) => [u.id, u.name ?? u.email ?? "—"]));
  const STAGE_TH: Record<string, string> = { todo: "รอทำ", in_progress: "กำลังทำ", blocked: "ติดขัด", done: "เสร็จ", cancelled: "ยกเลิก" };
  const PRIORITY_TH: Record<string, string> = { URGENT: "เร่งด่วน", HIGH: "สูง", MEDIUM: "ปานกลาง", LOW: "ต่ำ" };
  const historyLabel = (action: string, metadata: unknown) => {
    const m = (metadata ?? {}) as { toLabel?: string; fromLabel?: string; board?: string; to?: string; cleared?: boolean; count?: number };
    if (action === "task.create") return "สร้างงาน";
    if (action === "task.delete") return "ลบงาน";
    if (action === "task.stage") {
      const to = m.toLabel ?? "—";
      return m.fromLabel ? `ย้ายคอลัมน์ ${m.fromLabel} → ${to}` : `ย้ายไปคอลัมน์ ${to}`;
    }
    if (action === "task.assignees") return m.count ? `เปลี่ยนผู้รับผิดชอบ (${m.count} คน)` : "เปลี่ยนผู้รับผิดชอบ";
    if (action === "task.board") return "ย้ายบอร์ด";
    if (action === "task.priority") return `เปลี่ยนความสำคัญ → ${PRIORITY_TH[m.to ?? ""] ?? m.to ?? "—"}`;
    if (action === "task.due") return m.cleared ? "ล้างกำหนดส่ง" : "ตั้ง/แก้กำหนดส่ง";
    if (action === "task.description") return "แก้ไขรายละเอียด";
    if (action.startsWith("task.status.")) {
      const s = action.replace("task.status.", "");
      return `เปลี่ยนสถานะ → ${STAGE_TH[s] ?? s}`;
    }
    return action;
  };
  const history: HistoryItem[] = auditLogs.map((a) => ({
    id: a.id,
    text: historyLabel(a.action, a.metadata),
    who: a.userId ? auName.get(a.userId) ?? "—" : "ระบบ",
    at: a.createdAt.toISOString(),
    action: a.action,
  }));
  const worklogs: WorklogItem[] = worklogRows.map((w) => ({
    id: w.id,
    minutes: w.minutes,
    note: w.note,
    who: w.user?.name ?? w.user?.email ?? "—",
    at: w.loggedAt.toISOString(),
    canDelete: w.userId === session!.user.id || ["CEO", "ADMIN"].includes(session!.user.role),
  }));
  // คนที่ mention ได้ในคอมเมนต์ = สมาชิกโปรเจค + ผู้รับผิดชอบงาน (ตัดซ้ำด้วย id)
  const commentPeople = Array.from(
    new Map([...(task.project?.members ?? []), ...task.assignees].map((u) => [u.id, { id: u.id, name: u.name, email: u.email, image: u.image }])).values(),
  );
  // Time summary: actual logged time (worklog total, falling back to the manual
  // actualMinutes field) vs the estimate, plus deadline status.
  const spentMinutes = worklogRows.reduce((s, w) => s + w.minutes, 0) || task.actualMinutes || 0;

  const priorityColor: Record<string, string> = {
    URGENT: "bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/30",
    HIGH: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30",
    MEDIUM: "bg-sky-500/10 text-sky-600 dark:text-sky-300 border-sky-500/30",
    LOW: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
  };

  const statusTone: Record<string, string> = {
    TODO: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
    IN_PROGRESS: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30",
    BLOCKED: "bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/30",
    DONE: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/30",
    CANCELLED: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
  };

  const stageLabel = task.board
    ? (() => { const cs = resolveBoardColumns(task.project?.boardConfig, task.board); return (cs.find((c) => c.id === task.stage) ?? cs[0])?.label; })()
    : null;

  return (
    <div className="space-y-3">
      <BackButton />

      {/* Header */}
      <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <TaskTitleEditor taskId={task.id} initial={task.title} canEdit={canEditTask} />
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
              <span className="rounded-md border border-tint/10 bg-tint/5 px-2 py-0.5 font-mono text-muted-foreground">{task.code ?? `#${task.number}`}</span>
              <Badge variant="outline" className={cn("gap-1", priorityColor[task.priority])}><PriorityIcon priority={task.priority} /> {PRIORITY_TH[task.priority] ?? task.priority}</Badge>
              {task.board ? (
                <Badge variant="outline" className={cn("border-tint/10 bg-tint/5", STAGE_COLOR[task.stage ?? ""]?.text)}>{stageLabel}</Badge>
              ) : (
                <Badge variant="outline" className={statusTone[task.status]}>{task.status}</Badge>
              )}
              {task.board && (
                <Badge variant="outline" className="border-tint/10 bg-tint/5"><LayoutGrid className="mr-1 size-3" /> {task.project?.boards.find((b) => b.key === task.board)?.label ?? task.board}</Badge>
              )}
              {task.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="gap-1 border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-200"><Tag className="size-3" /> {tag}</Badge>
              ))}
              {isOverdue && <Badge variant="outline" className="border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-200">เกินกำหนด</Badge>}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {canShare && <TaskShareButton taskId={task.id} slug={task.project?.slug ?? ""} shares={task.shares} />}
            {canDeleteTask && <DeleteTaskButton taskId={task.id} />}
          </div>
        </div>

        {/* Connected people / project / due */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {task.creator && <PersonChip label="ผู้สร้าง" person={task.creator} linkable={canSeePerson} />}
          {task.project && (
            <Chip href={`/projects/${task.project.slug}`}>
              {task.project.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={task.project.logoUrl} alt="" className="size-4 rounded object-contain" />
              ) : (
                <span className="size-2 rounded-full" style={{ background: task.project.color ?? "#a1a1aa" }} />
              )}
              {task.project.name}
            </Chip>
          )}
          {task.dueDate && <Chip><Clock className="size-3.5" /> ครบ {formatThaiDateShort(task.dueDate)}</Chip>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* Left — content body (tabbed) */}
        <div className="space-y-3 lg:col-span-2">
          <TaskTabs
            tabs={[
              {
                key: "detail",
                label: "รายละเอียด",
                content: (
                  <div className="space-y-3">
                    <Panel title="รายละเอียด">
                      <TaskDescriptionEditor taskId={task.id} initial={task.description} canEdit={canEditTask} />
                    </Panel>
                    <Panel title="ไฟล์แนบ" count={task.attachments.length}>
                      {task.attachments.length > 0 && (
                        <TaskAttachmentGallery
                          attachments={task.attachments.map((a) => ({ id: a.id, filename: a.filename, mimeType: a.mimeType, size: a.size, isImage: a.isImage, isVideo: a.isVideo }))}
                        />
                      )}
                      <div className="mt-3"><TaskAttachmentUpload taskId={task.id} /></div>
                      <DeletableAttachmentList attachments={task.attachments.map((a) => ({ id: a.id, filename: a.filename, source: a.source }))} />
                    </Panel>
                    {/* Comments live here too — used constantly, so kept on the main tab. */}
                    <Panel title="ความคิดเห็น" count={commentData.length}>
                      <TaskCommentSection
                        taskId={task.id}
                        comments={commentData}
                        people={commentPeople}
                      />
                    </Panel>
                  </div>
                ),
              },
              {
                key: "bugs",
                label: "Bugs",
                count: bugList.length,
                content: (
                  <Panel title="Bugs" count={bugList.length}>
                    <TaskBugList
                      taskId={task.id}
                      projectSlug={task.project?.slug ?? null}
                      initial={bugList}
                      feedbackOptions={feedbackOptions}
                      canEdit={canEditTask}
                    />
                  </Panel>
                ),
              },
              {
                key: "feedback",
                label: "Feedback",
                count: linkedFeedback.length + customerNotes.length,
                content: (
                  <Panel title="Feedback ลูกค้า" count={linkedFeedback.length + customerNotes.length}>
                    {linkedFeedback.length === 0 && customerNotes.length === 0 ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">ยังไม่มี feedback — คอมเมนต์ที่ลูกค้าส่งมาตอนตรวจรับ (UAT) จะมาแสดงที่นี่</p>
                    ) : (
                      <div className="space-y-4">
                        {customerNotes.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-xs font-medium text-muted-foreground">จากการตรวจรับ (UAT)</div>
                            {customerNotes.map((n) => (
                              <div key={n.id} className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <MessageSquareText className="size-3.5 text-sky-600 dark:text-sky-300" /> {n.authorName ?? "ลูกค้า"} · {formatThaiDateShort(new Date(n.createdAt))}
                                </div>
                                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/90">{n.body}</p>
                              </div>
                            ))}
                          </div>
                        )}
                        {linkedFeedback.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-xs font-medium text-muted-foreground">จาก feedback board</div>
                            {linkedFeedback.map((f) => (
                              <Link
                                key={f.id}
                                href={`/projects/${task.project?.slug}/feedback`}
                                className="block rounded-lg border border-tint/10 bg-tint/[0.02] p-3 transition hover:bg-tint/5"
                              >
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <MessageSquareText className="size-3.5 text-sky-600 dark:text-sky-300" /> feedback ลูกค้า · {f.date ? formatThaiDateShort(new Date(f.date)) : "—"}
                                </div>
                                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/90">{f.text}</p>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </Panel>
                ),
              },
              {
                key: "review",
                label: "ตรวจรับงาน",
                content: (
                  <Panel title="ตรวจรับงาน (ลูกค้า)">
                    <TaskReviewPanel
                      taskId={task.id}
                      canEdit={canEditTask}
                      verdict={task.customerReview}
                      reviewedBy={task.customerReviewBy}
                      reviewedAt={task.customerReviewAt ? task.customerReviewAt.toISOString() : null}
                      uatUrl={task.uatUrl}
                      customerNotes={customerNotes}
                      items={task.reviewItems.map((r) => ({ id: r.id, label: r.label, status: r.status, note: r.note, reviewedBy: r.reviewedBy, reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null }))}
                    />
                  </Panel>
                ),
              },
              {
                key: "activity",
                label: "Activity",
                content: (
                  <Panel title="Activity">
                    <TaskActivity taskId={task.id} canLog={canEditTask} comments={commentData} history={history} worklogs={worklogs} people={commentPeople} />
                  </Panel>
                ),
              },
            ]}
          />

          {task.aiInsight && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5">
              <div className="border-b border-amber-500/20 px-4 py-2.5 text-sm font-semibold text-amber-600 dark:text-amber-300">AI Insight</div>
              <p className="whitespace-pre-wrap p-4 text-[15px] leading-relaxed text-amber-700 dark:text-amber-100/80">{task.aiInsight}</p>
            </div>
          )}
        </div>

        {/* Right — status / assignment / time / meta */}
        <div className="space-y-3">
          <Panel title="สถานะ & บอร์ด">
            <div className="space-y-3">
              {canEditTask ? (
                <>
                  <Field label="ความสำคัญ"><TaskPrioritySelect taskId={task.id} priority={task.priority} /></Field>
                  {!task.board && <Field label="สถานะ"><TaskStatusControls taskId={task.id} currentStatus={task.status} /></Field>}
                  <Field label="บอร์ด">
                    <div className="flex flex-wrap items-center gap-2">
                      <TaskBoardSelect taskId={task.id} board={task.board} boards={task.project?.boards ?? []} />
                      {task.board && task.project && (
                        <Link href={`/projects/${task.project.slug}/${task.board}`} className="text-xs text-sky-600 dark:text-sky-300 hover:underline">เปิดบอร์ด</Link>
                      )}
                    </div>
                  </Field>
                  {task.board && <Field label="ขั้นตอน"><TaskStageSelect taskId={task.id} columns={resolveBoardColumns(task.project?.boardConfig, task.board)} stage={task.stage} /></Field>}
                </>
              ) : (
                <Field label="สถานะ">
                  {task.board ? <span className={STAGE_COLOR[task.stage ?? ""]?.text}>{stageLabel}</span> : task.status}
                </Field>
              )}
            </div>
          </Panel>

          <Panel title="มอบหมายงาน">
            <Field label="ผู้รับผิดชอบ">
              <TaskAssigneesEditor taskId={task.id} assignees={task.assignees} canEdit={canEditTask} candidates={task.project?.members} primaryId={task.assigneeId} />
            </Field>
          </Panel>

          <Panel title="เวลา & กำหนดส่ง">
            <div className="space-y-3">
              <Field label="กำหนดส่ง"><TaskDueEditor taskId={task.id} due={task.dueDate ? task.dueDate.toISOString() : null} canEdit={canEditTask} /></Field>
              <Field label="สร้างเมื่อ">{`${formatThaiDateShort(task.createdAt)} ${formatTime(task.createdAt)}`}</Field>
              {task.startedAt && <Field label="เริ่มทำ">{`${formatThaiDateShort(task.startedAt)} ${formatTime(task.startedAt)}`}</Field>}
              {task.completedAt && <Field label="เสร็จเมื่อ">{`${formatThaiDateShort(task.completedAt)} ${formatTime(task.completedAt)}`}</Field>}
              <TimeSummary
                estimatedMinutes={task.estimatedMinutes}
                spentMinutes={spentMinutes}
                status={task.status}
                dueDate={task.dueDate ? task.dueDate.toISOString() : null}
                completedAt={task.completedAt ? task.completedAt.toISOString() : null}
                startedAt={task.startedAt ? task.startedAt.toISOString() : null}
                createdAt={task.createdAt.toISOString()}
                nowMs={nowMs}
              />
            </div>
          </Panel>

          {(task.team || task.tags.length > 0) && (
            <Panel title="ข้อมูลอื่น">
              <div className="space-y-3">
                {task.team && <Field label="ทีม">{task.team.name}</Field>}
                {task.tags.length > 0 && <Field label="Tags">{task.tags.join(", ")}</Field>}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

const WORKDAY_MIN = 480; // 8 ชั่วโมง = 1 วันทำงาน
function fmtMins(m: number) {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return [h ? `${h}ชม.` : "", mm ? `${mm}น.` : ""].filter(Boolean).join(" ") || "0น.";
}
const dayDiff = (laterMs: number, earlierMs: number) => Math.ceil((laterMs - earlierMs) / 86400000);

// สรุปผลเวลา: ใช้จริง vs ประเมิน + สถานะกำหนดส่ง + ป้าย "ยังไม่เสร็จ"
function TimeSummary({
  estimatedMinutes,
  spentMinutes,
  status,
  dueDate,
  completedAt,
  startedAt,
  createdAt,
  nowMs,
}: {
  estimatedMinutes: number | null;
  spentMinutes: number;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
  startedAt: string | null;
  createdAt: string;
  nowMs: number;
}) {
  const notDone = status !== "DONE" && status !== "CANCELLED";
  const over = estimatedMinutes != null ? spentMinutes - estimatedMinutes : null;
  // เทียบเวลาที่ใช้จริง vs ที่ประเมิน — ทั้งเกินและไวกว่า
  let estText: { text: string; tone: string } | null = null;
  if (over != null && spentMinutes > 0) {
    if (over > 0) {
      estText = { text: over >= WORKDAY_MIN ? `เกินประเมิน ${(over / WORKDAY_MIN).toFixed(1)} วันทำงาน` : `เกินประเมิน ${fmtMins(over)}`, tone: "text-amber-600 dark:text-amber-300" };
    } else if (over < 0) {
      estText = { text: `ไวกว่าประเมิน ${fmtMins(-over)}`, tone: "text-emerald-600 dark:text-emerald-300" };
    } else {
      estText = { text: "ตรงตามประเมินพอดี", tone: "text-emerald-600 dark:text-emerald-300" };
    }
  }

  // ระยะเวลาทำงาน (จำนวนวัน): กำลังทำ = นับจากเริ่ม/สร้างถึงตอนนี้; เสร็จแล้ว = เริ่มถึงเสร็จ
  const startMs = startedAt ? new Date(startedAt).getTime() : new Date(createdAt).getTime();
  let elapsed: { text: string; tone: string } | null = null;
  if (status === "DONE" && completedAt) {
    const d = Math.max(0, dayDiff(new Date(completedAt).getTime(), startMs));
    elapsed = { text: `ใช้เวลาทำ ${d === 0 ? "ภายในวันเดียว" : `${d} วัน`}`, tone: "text-muted-foreground" };
  } else if (notDone) {
    const d = Math.max(0, dayDiff(nowMs, startMs));
    elapsed = { text: d === 0 ? "เริ่มวันนี้" : `ทำมาแล้ว ${d} วัน`, tone: d > 14 ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground" };
  }

  // สถานะกำหนดส่ง
  let dueText: { text: string; tone: string } | null = null;
  if (dueDate) {
    const due = new Date(dueDate).getTime();
    if (status === "DONE" && completedAt) {
      const late = dayDiff(new Date(completedAt).getTime(), due);
      dueText = late > 0
        ? { text: `เสร็จช้ากว่ากำหนด ${late} วัน`, tone: "text-amber-600 dark:text-amber-300" }
        : { text: "เสร็จตรงเวลา", tone: "text-emerald-600 dark:text-emerald-300" };
    } else if (notDone) {
      const overdue = dayDiff(nowMs, due);
      dueText = overdue > 0
        ? { text: `เกินกำหนด ${overdue} วัน`, tone: "text-red-600 dark:text-red-300" }
        : { text: `เหลือ ${-overdue + 1} วันถึงกำหนด`, tone: "text-muted-foreground" };
    }
  } else if (notDone) {
    // ยังไม่กำหนดวันส่ง — เตือนให้กำหนด
    dueText = { text: "ยังไม่กำหนดวันส่ง — ควรกำหนด", tone: "text-amber-600 dark:text-amber-300" };
  }

  return (
    <Field label="สรุปเวลา">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
          <span className="text-muted-foreground">ใช้จริง</span>
          <span className="font-semibold tabular-nums text-foreground">{fmtMins(spentMinutes)}</span>
          {estimatedMinutes != null && (
            <span className="text-xs text-muted-foreground">/ ประเมิน {fmtMins(estimatedMinutes)}</span>
          )}
        </div>
        {estText && <div className={`text-xs font-medium ${estText.tone}`}>{estText.text}</div>}
        <div className="flex flex-wrap items-center gap-1.5">
          {notDone && (
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-200">
              ยังไม่เสร็จ
            </span>
          )}
          {elapsed && (
            <span className={`rounded-full border border-tint/10 bg-tint/5 px-2 py-0.5 text-[11px] font-medium ${elapsed.tone}`}>
              {elapsed.text}
            </span>
          )}
          {dueText && (
            <span className={`rounded-full border border-tint/10 bg-tint/5 px-2 py-0.5 text-[11px] font-medium ${dueText.tone}`}>
              {dueText.text}
            </span>
          )}
        </div>
      </div>
    </Field>
  );
}

function Chip({ children, href }: { children: React.ReactNode; href?: string }) {
  const cls =
    "inline-flex items-center gap-1.5 rounded-full border border-tint/10 bg-tint/5 px-2.5 py-1 text-xs text-muted-foreground";
  return href ? (
    <Link href={href} className={`${cls} transition hover:border-tint/25 hover:text-foreground`}>
      {children}
    </Link>
  ) : (
    <span className={cls}>{children}</span>
  );
}

function PersonChip({
  label,
  person,
  linkable,
}: {
  label: string;
  person: { id: string; name: string | null; image: string | null; email?: string | null };
  linkable: boolean;
}) {
  const name = person.name ?? person.email ?? "—";
  return (
    <Chip href={linkable ? `/ceo/people/${person.id}` : undefined}>
      <Avatar className="size-4">
        {person.image && <AvatarImage src={person.image} />}
        <AvatarFallback className="bg-muted text-[8px]">{name[0] ?? "?"}</AvatarFallback>
      </Avatar>
      <span className="text-muted-foreground">{label}:</span> {name}
    </Chip>
  );
}
