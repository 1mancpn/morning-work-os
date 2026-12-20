// Canonical link to a task card. Project tasks live under their project path;
// project-less (personal) tasks stay at /tasks/<id>. A bare /tasks/<id> for a
// project task still works (it redirects), so callers without a slug can omit it.
export function taskHref(id: string, projectSlug?: string | null): string {
  return projectSlug ? `/projects/${projectSlug}/tasks/${id}` : `/tasks/${id}`;
}
