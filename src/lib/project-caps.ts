// สิทธิ์รายคนต่อโปรเจกต์ (per-project granular capabilities) — PURE module (no prisma),
// safe to import from client components. Server-only helpers live in project-access.ts.

export type ProjectCap =
  | "task.create"
  | "task.edit"
  | "task.delete"
  | "board.manage"
  | "doc.edit"
  | "vault.access"
  | "member.manage";

export const PROJECT_CAPS: { key: ProjectCap; label: string; hint?: string }[] = [
  { key: "task.create", label: "สร้างงาน", hint: "เพิ่มการ์ดงานในบอร์ด" },
  { key: "task.edit", label: "แก้ไขงาน", hint: "แก้/ย้าย/เปลี่ยนสถานะการ์ดของคนอื่น" },
  { key: "task.delete", label: "ลบงาน", hint: "ลบการ์ดงาน" },
  { key: "board.manage", label: "จัดการบอร์ด", hint: "เพิ่ม/ลบ/แก้บอร์ดและคอลัมน์" },
  { key: "doc.edit", label: "แก้เอกสาร/ประชุม", hint: "โน้ต ประชุม golive deploy feedback phase" },
  { key: "vault.access", label: "เข้าตู้เซฟรหัส", hint: "ดู/แก้รหัสในตู้เซฟ" },
  { key: "member.manage", label: "จัดการสมาชิก & สิทธิ์", hint: "เพิ่ม/ลบสมาชิก ตั้งสิทธิ์ และการมองเห็นแท็บ" },
];

export const ALL_CAPS: ProjectCap[] = PROJECT_CAPS.map((c) => c.key);

// คนที่เป็นสมาชิกแต่ยังไม่ถูกตั้งค่าสิทธิ์ → ได้ค่า default นี้ (เท่ากับสิ่งที่สมาชิกทำได้อยู่เดิม → ไม่ regress)
export const DEFAULT_MEMBER_CAPS: ProjectCap[] = ["task.create", "task.edit", "doc.edit", "vault.access"];

const ADMIN_ROLES = new Set(["CEO", "ADMIN", "MANAGER"]);
export const isAdminRole = (role?: string | null) => !!role && ADMIN_ROLES.has(role);

type IdRef = { id: string };
export type ProjectAccessInput = {
  ownerId: string | null;
  members?: IdRef[];
  boardManagers?: IdRef[];
  memberPerms?: string | null;
  tabVisibility?: string | null;
};

export function parseMap(json: string | null | undefined): Record<string, string[]> {
  if (!json) return {};
  try { const o = JSON.parse(json); return o && typeof o === "object" ? o : {}; } catch { return {}; }
}

// คำนวณสิทธิ์ที่แท้จริงของ user หนึ่งคนในโปรเจกต์ — pure, ใช้ได้ทั้งฝั่ง server และ client
export function getEffectiveCaps(project: ProjectAccessInput, userId: string, role?: string | null): Set<ProjectCap> {
  if (isAdminRole(role)) return new Set(ALL_CAPS);
  if (project.ownerId && project.ownerId === userId) return new Set(ALL_CAPS);
  const isMember = (project.members ?? []).some((m) => m.id === userId);
  if (!isMember) return new Set();
  const perms = parseMap(project.memberPerms);
  const explicit = perms[userId];
  const caps = new Set<ProjectCap>(
    Array.isArray(explicit)
      ? explicit.filter((c): c is ProjectCap => (ALL_CAPS as string[]).includes(c))
      : DEFAULT_MEMBER_CAPS,
  );
  // back-compat: คนใน boardManagers ได้ board.manage เสมอ
  if ((project.boardManagers ?? []).some((m) => m.id === userId)) caps.add("board.manage");
  return caps;
}

export const hasCap = (caps: Set<ProjectCap>, cap: ProjectCap) => caps.has(cap);

// เห็นแท็บนี้ไหม — admin/owner เห็นหมด; tabVisibility ว่าง/ไม่มี = ทุกคนเห็น
export function canSeeTab(project: ProjectAccessInput, userId: string, role: string | null | undefined, tabKey: string): boolean {
  if (isAdminRole(role)) return true;
  if (project.ownerId && project.ownerId === userId) return true;
  const vis = parseMap(project.tabVisibility);
  const allowed = vis[tabKey];
  if (!allowed || allowed.length === 0) return true; // empty = everyone
  return allowed.includes(userId);
}

export type ProjectAccess = {
  isAdmin: boolean;
  isOwner: boolean;
  isMember: boolean;
  caps: Set<ProjectCap>;
  canManagePerms: boolean;
  project: ProjectAccessInput;
};

// สร้าง ProjectAccess จากข้อมูลโปรเจกต์ที่โหลดมาแล้ว (ไม่ยิง DB)
export function buildAccess(project: ProjectAccessInput, userId: string, role?: string | null): ProjectAccess {
  const isAdmin = isAdminRole(role);
  const isOwner = !!project.ownerId && project.ownerId === userId;
  const isMember = isOwner || (project.members ?? []).some((m) => m.id === userId);
  const caps = getEffectiveCaps(project, userId, role);
  return {
    isAdmin,
    isOwner,
    isMember,
    caps,
    canManagePerms: isAdmin || isOwner || caps.has("member.manage"),
    project,
  };
}
