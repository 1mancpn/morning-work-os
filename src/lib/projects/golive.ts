// Go-live is tracked by the *Go-Live task* — the milestone task in a project (e.g.
// "Phase 6 — Go-Live & ส่งมอบระบบ"), NOT by project.endDate (that's the project end date)
// nor by project.goLiveAt (a phase-toggle timestamp that gets stamped prematurely).
// The phase-stamp only survives as a fallback for projects that have no such task.
//
// Pure + client-safe (no prisma import) so both server pages and the public share
// client board can share one source of truth.

export const GOLIVE_RE = /go[\s\-‑]?live|golive|ส่งมอบ/i;

type Dateish = Date | string | null | undefined;
type GoLiveTaskLike = { title: string; dueDate: Dateish; status: string; completedAt?: Dateish };

const ms = (d: Dateish): number | null => {
  if (!d) return null;
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? null : t;
};

// The final Go-Live milestone task: title matches the keyword, has a due date, and among
// several matches (phased go-lives) we take the latest due date — the true delivery.
export function pickGoLiveTask<T extends GoLiveTaskLike>(tasks: T[]): T | null {
  const matches = tasks.filter((t) => t.dueDate && GOLIVE_RE.test(t.title));
  if (!matches.length) return null;
  return matches.reduce((a, b) => ((ms(b.dueDate) ?? 0) > (ms(a.dueDate) ?? 0) ? b : a));
}

export type GoLiveInfo = {
  target: Date | null; // planned Go-Live date (task dueDate, else project endDate)
  actual: Date | null; // when it actually went live (task completedAt, else phase-stamp)
  isLive: boolean; // has the project actually reached Go-Live yet
  varianceDays: number | null; // actual − target in days, only meaningful once live (+ late, − early)
};

// Resolve go-live status for one project from its tasks, falling back to the legacy
// phase-stamp (goLiveAt) only when the project has no Go-Live task at all.
export function resolveGoLive(opts: {
  tasks: GoLiveTaskLike[];
  endDate: Dateish;
  goLiveAt: Dateish;
}): GoLiveInfo {
  const task = pickGoLiveTask(opts.tasks);
  const targetMs = task ? ms(task.dueDate) : ms(opts.endDate);
  const isLive = task ? task.status === "DONE" : !!opts.goLiveAt;
  const actualMs = task ? ms(task.completedAt) : ms(opts.goLiveAt);
  const varianceDays =
    isLive && actualMs != null && targetMs != null
      ? Math.round((actualMs - targetMs) / 86400000)
      : null;
  return {
    target: targetMs != null ? new Date(targetMs) : null,
    actual: actualMs != null ? new Date(actualMs) : null,
    isLive,
    varianceDays,
  };
}
