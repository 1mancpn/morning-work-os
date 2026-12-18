// Classify a notification into a color-coded category from its payload/subject.
// Shared by the bell (server seed + /api) and the dashboard card so colors match.
export type NotifKind =
  | "mention" | "comment" | "task" | "content" | "recruit"
  | "meeting" | "project" | "leave" | "approval" | "goal" | "other";

export function notificationKind(payload: unknown, subject: string | null): NotifKind {
  const p = (payload ?? {}) as Record<string, unknown>;
  const s = subject ?? "";
  if (s.includes("กล่าวถึงคุณ")) return "mention";
  if (s.includes("คอมเมนต์") || s.includes("ความคิดเห็น")) return "comment";
  if (p.type === "recruit_assigned" || typeof p.recruitId === "string") return "recruit";
  if (p.type === "content_assigned" || typeof p.contentId === "string") return "content";
  if (typeof p.taskId === "string") return "task";
  if (typeof p.projectSlug === "string") {
    if (p.tab === "meeting" || p.tab === "training") return "meeting";
    return "project";
  }
  if (typeof p.leaveId === "string" || s.includes("ลา")) return "leave";
  if (p.type === "approval_request" || typeof p.pendingUserId === "string" || s.includes("อนุมัติ")) return "approval";
  if (typeof p.goalId === "string" || p.type === "goal_comment") return "goal";
  return "other";
}

// dot = colored bullet; chip = colored category pill (border+bg+text)
export const NOTIF_META: Record<NotifKind, { label: string; dot: string; chip: string }> = {
  mention:  { label: "กล่าวถึง",  dot: "bg-pink-500",    chip: "border-pink-500/30 bg-pink-500/10 text-pink-700 dark:text-pink-200" },
  comment:  { label: "คอมเมนต์",  dot: "bg-violet-500",  chip: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-200" },
  task:     { label: "งาน",        dot: "bg-sky-500",     chip: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200" },
  content:  { label: "คอนเทนต์",   dot: "bg-amber-500",   chip: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200" },
  recruit:  { label: "รับสมัคร",   dot: "bg-emerald-500", chip: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200" },
  meeting:  { label: "ประชุม",     dot: "bg-cyan-500",    chip: "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-200" },
  project:  { label: "โปรเจกต์",   dot: "bg-indigo-500",  chip: "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-200" },
  leave:    { label: "ลา/โอที",    dot: "bg-orange-500",  chip: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-200" },
  approval: { label: "อนุมัติ",    dot: "bg-red-500",     chip: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-200" },
  goal:     { label: "เป้าหมาย",   dot: "bg-fuchsia-500", chip: "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-200" },
  other:    { label: "อื่น ๆ",     dot: "bg-zinc-400",    chip: "border-zinc-400/30 bg-zinc-400/10 text-zinc-600 dark:text-zinc-300" },
};
