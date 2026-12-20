import { requireActiveUser } from "@/lib/auth-guard";
import { TaskDetailView } from "@/components/tasks/task-detail-view";

// Dynamic: auth + canonical redirect live inside TaskDetailView, so force
// per-request rendering (the wrapper reads no dynamic API itself).
export const dynamic = "force-dynamic";

// Canonical home for a project's task card. Concrete route — takes precedence over
// the sibling [[...section]] catch-all, so a board/tab segment never matches here.
// TaskDetailView redirects to the correct slug if it drifts, or to /tasks/<id> for a
// project-less task.
export default async function ProjectTaskDetailPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  await requireActiveUser();
  const { slug, id } = await params;
  return <TaskDetailView id={id} fromSlug={slug} />;
}
