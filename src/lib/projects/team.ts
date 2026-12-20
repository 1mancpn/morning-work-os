// หัวหน้าโปรเจค + ตำแหน่ง/บทบาทรายคนในโปรเจค (per-project lead + member roles).
// PURE module (no prisma) — client-safe. เก็บใน Project.teamMeta (JSON).

export type TeamRole = { title: string; order: number };
export type TeamMeta = { lead: string | null; roles: Record<string, TeamRole> };

export function parseTeamMeta(json: string | null | undefined): TeamMeta {
  if (!json) return { lead: null, roles: {} };
  try {
    const o = JSON.parse(json);
    const lead = typeof o?.lead === "string" ? o.lead : null;
    const roles: Record<string, TeamRole> = {};
    if (o?.roles && typeof o.roles === "object") {
      for (const [uid, v] of Object.entries(o.roles as Record<string, unknown>)) {
        const rv = v as { title?: unknown; order?: unknown };
        roles[uid] = {
          title: typeof rv?.title === "string" ? rv.title : "",
          order: typeof rv?.order === "number" ? rv.order : 0,
        };
      }
    }
    return { lead, roles };
  } catch {
    return { lead: null, roles: {} };
  }
}

export type TeamPerson = {
  id: string;
  name: string | null;
  image: string | null;
  email: string | null;
  position?: string | null;
  department?: string | null;
  phone?: string | null;
};

export type SortedTeamPerson = TeamPerson & { roleTitle: string; order: number; isLead: boolean };

// เรียงสมาชิก: หัวหน้าก่อนเสมอ → ตาม order ของตำแหน่งในโปรเจค (น้อย=บนสุด) → ชื่อ
export function sortTeam(members: TeamPerson[], meta: TeamMeta): SortedTeamPerson[] {
  return members
    .map((m) => {
      const r = meta.roles[m.id];
      return {
        ...m,
        roleTitle: r?.title ?? "",
        order: r?.order ?? Number.MAX_SAFE_INTEGER,
        isLead: meta.lead === m.id,
      };
    })
    .sort((a, b) => {
      if (a.isLead !== b.isLead) return a.isLead ? -1 : 1;
      if (a.order !== b.order) return a.order - b.order;
      return (a.name ?? a.email ?? "").localeCompare(b.name ?? b.email ?? "", "th");
    });
}
