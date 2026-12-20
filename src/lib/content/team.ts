// Curated content-team allowlist (ContentConfig.teamIds, JSON array of User.id).

export function parseTeamIds(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const a = JSON.parse(json);
    return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

// Ordering for content assignee pickers: every active user is selectable, but
// curated content-team members are pinned to the top (each group keeps its
// incoming order — callers pass users already sorted by name). Previously this
// FILTERED to team-only, which made non-team people (incl. CEO/managers)
// impossible to assign; now they're just listed below the team.
export function sortTeamFirst<T extends { id: string }>(users: T[], teamIds: string[]): T[] {
  if (!teamIds.length) return users;
  const set = new Set(teamIds);
  return [...users.filter((u) => set.has(u.id)), ...users.filter((u) => !set.has(u.id))];
}
