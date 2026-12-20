import { requireActiveUser } from "@/lib/auth-guard";
import { TaskDetailView } from "@/components/tasks/task-detail-view";

// Dynamic: the wrapper itself reads no dynamic API (auth lives inside
// TaskDetailView), so Next would otherwise treat this route as static and skip the
// canonical redirect. Force per-request rendering.
export const dynamic = "force-dynamic";

// Canonical home for project-LESS (personal) tasks. A task that belongs to a
// project is redirected by TaskDetailView to /projects/<slug>/tasks/<id>.
// (Notifications store only taskId, so this slug-less route must keep working.)
export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireActiveUser();
  const { id } = await params;
  return <TaskDetailView id={id} fromSlug={null} />;
}
