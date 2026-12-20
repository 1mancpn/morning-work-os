import { getProjectAccess } from "@/lib/projects/access";

// Who can add / remove / rename / recolor / reorder a project's boards (and edit
// each board's columns): CEO/Admin/Manager, the project owner, a user in the
// project's `boardManagers`, or any member granted the `board.manage` capability.
export async function canManageBoards(projectId: string, userId: string, role: string): Promise<boolean> {
  const access = await getProjectAccess(projectId, userId, role);
  return !!access && access.caps.has("board.manage");
}
