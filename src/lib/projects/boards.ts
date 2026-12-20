import type { TaskBoard, TaskStatus } from "@prisma/client";

// Stage (board column) drives the task's status, so KPIs stay correct while
// users only manage the board column. (Legacy global mapping — kept as fallback;
// per-project configs use column.type via colTypeToStatus.)
export function stageToStatus(stage: string): TaskStatus {
  if (stage === "DONE") return "DONE";
  if (stage === "CANCEL") return "CANCELLED";
  if (stage === "TODO" || stage === "NEXT_PLAN") return "TODO";
  return "IN_PROGRESS";
}

// ── Customizable board columns (per project) ────────────────────────────────
export type ColType = "todo" | "active" | "done" | "cancel";
export type ColLink = { board: string; colId: string };
export type BoardColumn = { id: string; label: string; color: string; type: ColType; links?: ColLink[] };

export const colTypeToStatus = (t: ColType): TaskStatus =>
  t === "done" ? "DONE" : t === "cancel" ? "CANCELLED" : t === "todo" ? "TODO" : "IN_PROGRESS";

// Color palette for columns (theme-consistent).
export const PALETTE: { key: string; label: string; text: string; dot: string }[] = [
  { key: "zinc", label: "เทา", text: "text-muted-foreground", dot: "bg-zinc-400" },
  { key: "slate", label: "เทาเข้ม", text: "text-muted-foreground", dot: "bg-zinc-600" },
  { key: "violet", label: "ม่วง", text: "text-violet-600 dark:text-violet-300", dot: "bg-violet-400" },
  { key: "blue", label: "น้ำเงิน", text: "text-blue-600 dark:text-blue-300", dot: "bg-blue-400" },
  { key: "sky", label: "ฟ้า", text: "text-sky-600 dark:text-sky-300", dot: "bg-sky-400" },
  { key: "cyan", label: "ฟ้าคราม", text: "text-cyan-600 dark:text-cyan-300", dot: "bg-cyan-400" },
  { key: "teal", label: "เขียวน้ำทะเล", text: "text-teal-600 dark:text-teal-300", dot: "bg-teal-400" },
  { key: "emerald", label: "เขียว", text: "text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400" },
  { key: "lime", label: "เขียวมะนาว", text: "text-lime-600 dark:text-lime-300", dot: "bg-lime-400" },
  { key: "amber", label: "เหลือง", text: "text-amber-600 dark:text-amber-300", dot: "bg-amber-400" },
  { key: "orange", label: "ส้ม", text: "text-orange-600 dark:text-orange-300", dot: "bg-orange-400" },
  { key: "red", label: "แดง", text: "text-red-600 dark:text-red-300", dot: "bg-red-400" },
  { key: "purple", label: "ม่วงอมชมพู", text: "text-purple-600 dark:text-purple-300", dot: "bg-purple-400" },
  { key: "rose", label: "ชมพู", text: "text-rose-600 dark:text-rose-300", dot: "bg-rose-400" },
];
export const paletteOf = (key: string) => PALETTE.find((p) => p.key === key) ?? PALETTE[0];

// Default color + type for the built-in stage keys (used when generating defaults).
const DEFAULT_COLOR: Record<string, string> = {
  NEXT_PLAN: "violet", TODO: "zinc", IN_PROGRESS: "amber", DEFECT_LOG: "red",
  READY_FOR_REVIEW: "sky", IN_REVIEW: "blue", READY_FOR_TEST: "cyan", TESTING: "purple",
  DEPLOY_DEV: "orange", UAT: "teal", DEPLOY_PROD: "lime", DONE: "emerald", CANCEL: "slate",
};
const defaultType = (key: string): ColType =>
  key === "DONE" ? "done" : key === "CANCEL" ? "cancel" : key === "TODO" || key === "NEXT_PLAN" ? "todo" : "active";

// Build the default columns for a board from the built-in BOARD_STAGES.
// Unknown/custom board keys (added per project) fall back to a simple workflow.
export function defaultColumns(board: string): BoardColumn[] {
  const stages = BOARD_STAGES[board as TaskBoard] ?? DEFAULT_STAGES;
  return stages.map((s) => ({ id: s.key, label: s.label, color: DEFAULT_COLOR[s.key] ?? "zinc", type: defaultType(s.key) }));
}

// Resolve effective columns for a board from a project's saved config (JSON string).
export function resolveBoardColumns(boardConfig: string | null | undefined, board: string): BoardColumn[] {
  if (boardConfig) {
    try {
      const cfg = JSON.parse(boardConfig);
      const cols = cfg?.[board];
      if (Array.isArray(cols) && cols.length > 0) {
        return cols
          .filter((c) => c && typeof c.id === "string" && typeof c.label === "string")
          .map((c) => ({
            id: c.id,
            label: c.label,
            color: typeof c.color === "string" ? c.color : "zinc",
            type: (["todo", "active", "done", "cancel"].includes(c.type) ? c.type : "active") as ColType,
            links: Array.isArray(c.links)
              ? c.links.filter((l: unknown): l is ColLink => !!l && typeof (l as ColLink).board === "string" && typeof (l as ColLink).colId === "string")
              : undefined,
          }));
      }
    } catch {}
  }
  return defaultColumns(board);
}

// Status for a task's stage given the resolved columns (falls back to legacy mapping).
export function statusForStage(stage: string | null, columns: BoardColumn[]): TaskStatus {
  const col = columns.find((c) => c.id === stage);
  if (col) return colTypeToStatus(col.type);
  return stage ? stageToStatus(stage) : "TODO";
}

// Pick the column id on a board that best matches a status (for status→stage sync).
export function stageForStatus(status: TaskStatus, columns: BoardColumn[]): string {
  const want: ColType = status === "DONE" ? "done" : status === "CANCELLED" ? "cancel" : status === "TODO" ? "todo" : "active";
  return (columns.find((c) => c.type === want) ?? columns[0])?.id ?? "TODO";
}

// Resolve columns for every board at once (for cross-board mirror linking).
// Pass the project's board keys (dynamic); falls back to the standard set.
export function resolveAllBoards(
  boardConfig: string | null | undefined,
  boardKeys?: string[],
): Record<string, BoardColumn[]> {
  const keys = boardKeys && boardKeys.length > 0 ? boardKeys : TASK_BOARDS.map((b) => b.key);
  const out: Record<string, BoardColumn[]> = {};
  for (const k of keys) out[k] = resolveBoardColumns(boardConfig, k);
  return out;
}

// The column id a task currently sits in on its (home) board.
export function currentColumnId(stage: string | null, columns: BoardColumn[]): string | undefined {
  if (stage && columns.some((c) => c.id === stage)) return stage;
  return columns[0]?.id;
}

// Color per stage column (header + accent).
export const STAGE_COLOR: Record<string, { text: string; dot: string }> = {
  NEXT_PLAN: { text: "text-violet-600 dark:text-violet-300", dot: "bg-violet-400" },
  TODO: { text: "text-muted-foreground", dot: "bg-zinc-400" },
  IN_PROGRESS: { text: "text-amber-600 dark:text-amber-300", dot: "bg-amber-400" },
  DEFECT_LOG: { text: "text-red-600 dark:text-red-300", dot: "bg-red-400" },
  READY_FOR_REVIEW: { text: "text-sky-600 dark:text-sky-300", dot: "bg-sky-400" },
  IN_REVIEW: { text: "text-blue-600 dark:text-blue-300", dot: "bg-blue-400" },
  READY_FOR_TEST: { text: "text-cyan-600 dark:text-cyan-300", dot: "bg-cyan-400" },
  TESTING: { text: "text-purple-600 dark:text-purple-300", dot: "bg-purple-400" },
  DEPLOY_DEV: { text: "text-orange-600 dark:text-orange-300", dot: "bg-orange-400" },
  UAT: { text: "text-teal-600 dark:text-teal-300", dot: "bg-teal-400" },
  DEPLOY_PROD: { text: "text-lime-600 dark:text-lime-300", dot: "bg-lime-400" },
  DONE: { text: "text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400" },
  CANCEL: { text: "text-muted-foreground", dot: "bg-zinc-600" },
};

// Standard discipline boards — used as the seed set for a new project and as the
// fallback when a project has no ProjectBoard rows yet.
export const TASK_BOARDS: { key: TaskBoard; label: string }[] = [
  { key: "BA", label: "BA" },
  { key: "UX_UI", label: "UX/UI" },
  { key: "DEV", label: "Dev" },
  { key: "OPS", label: "Ops" },
  { key: "TESTER", label: "Tester" },
];

// Default boards (key, label, color) seeded for every new project. Keys match the
// legacy TaskBoard enum values so historical Task.board values keep resolving.
export const DEFAULT_BOARD_SEED: { key: string; label: string; color: string }[] = [
  { key: "BA", label: "BA", color: "sky" },
  { key: "UX_UI", label: "UX/UI", color: "violet" },
  { key: "DEV", label: "Dev", color: "blue" },
  { key: "OPS", label: "Ops", color: "amber" },
  { key: "TESTER", label: "Tester", color: "emerald" },
];

export const BOARD_LABEL: Record<TaskBoard, string> = {
  BA: "BA",
  DEV: "Dev",
  OPS: "Ops",
  TESTER: "Tester",
  UX_UI: "UX/UI",
};

// Workflow columns (stages) per board. A task's `stage` places it in a column on
// that board's Kanban; this is separate from `status` (which drives KPIs).
export type StageCol = { key: string; label: string };

const DEFAULT_STAGES: StageCol[] = [
  { key: "TODO", label: "To Do" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "DONE", label: "Done" },
  { key: "CANCEL", label: "Cancel" },
];

export const BOARD_STAGES: Record<TaskBoard, StageCol[]> = {
  BA: [
    { key: "TODO", label: "To Do" },
    { key: "IN_PROGRESS", label: "In Progress" },
    { key: "DONE", label: "Done" },
    { key: "CANCEL", label: "Cancel" },
  ],
  DEV: [
    { key: "NEXT_PLAN", label: "Next Plan" },
    { key: "TODO", label: "To Do" },
    { key: "IN_PROGRESS", label: "In Progress" },
    { key: "DEFECT_LOG", label: "Defect Log" },
    { key: "READY_FOR_REVIEW", label: "Ready for Review" },
    { key: "IN_REVIEW", label: "In Review" },
    { key: "READY_FOR_TEST", label: "Ready for Test" },
    { key: "TESTING", label: "Testing" },
    { key: "DEPLOY_DEV", label: "Deploy on Dev" },
    { key: "UAT", label: "Test on UAT" },
    { key: "DEPLOY_PROD", label: "Deploy to Prod" },
    { key: "DONE", label: "Done" },
    { key: "CANCEL", label: "Cancel" },
  ],
  TESTER: [
    { key: "READY_FOR_TEST", label: "Ready for Test" },
    { key: "IN_PROGRESS", label: "In Progress" },
    { key: "DEFECT_LOG", label: "Defect Log" },
    { key: "DONE", label: "Done" },
    { key: "CANCEL", label: "Cancel" },
  ],
  OPS: DEFAULT_STAGES,
  UX_UI: DEFAULT_STAGES,
};

// Reverse map: pick a board stage column that matches a given status. Used when
// status changes elsewhere (e.g. /tasks kanban) so the board column stays in sync.
export function statusToStage(status: TaskStatus, board: string): string {
  const cols = BOARD_STAGES[board as TaskBoard] ?? DEFAULT_STAGES;
  const prefer: Record<string, string[]> = {
    DONE: ["DONE"],
    CANCELLED: ["CANCEL"],
    TODO: ["TODO", "NEXT_PLAN"],
    IN_PROGRESS: ["IN_PROGRESS"],
    BLOCKED: ["IN_PROGRESS"],
  };
  for (const k of prefer[status] ?? []) {
    if (cols.some((c) => c.key === k)) return k;
  }
  const found = cols.find((c) => stageToStatus(c.key) === status);
  return found?.key ?? cols[0]?.key ?? "TODO";
}
