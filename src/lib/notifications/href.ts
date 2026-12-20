// Resolve the in-app destination for a notification from its payload/subject.
// Shared by the topbar (server render) and /api/notifications (bell polling).
export function notificationHref(payload: unknown, subject: string | null): string {
  const p = (payload ?? {}) as Record<string, unknown>;
  // Task notifications store only taskId (no slug) — the /tasks/<id> route redirects
  // project tasks to their canonical /projects/<slug>/tasks/<id> URL.
  if (typeof p.taskId === "string") return `/tasks/${p.taskId}`;
  if (typeof p.contentId === "string") return `/content/${p.contentId}`;
  if (p.type === "recruit_assigned" || typeof p.recruitId === "string") return "/recruit";
  if (typeof p.projectSlug === "string") return `/projects/${p.projectSlug}${typeof p.tab === "string" ? `/${p.tab}` : ""}`;
  if (typeof p.leaveId === "string") return "/admin/leaves";
  if (p.type === "approval_request" || typeof p.pendingUserId === "string") return "/admin/approvals";
  if (typeof p.goalId === "string" || p.type === "goal_comment") return "/dashboard";
  if (typeof p.logbookId === "string") return "/mentor/logbook";
  if (typeof p.kudosId === "string") return "/me";
  if (typeof p.announcementId === "string") return "/company";
  const s = subject ?? "";
  if (s.includes("Weekly Report")) return "/dashboard";
  if (s.includes("ลา")) return "/admin/leaves";
  if (s.includes("เช็คอิน")) return "/checkin";
  return "/dashboard";
}
