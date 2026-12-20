import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canSeeTab, getEffectiveCaps } from "@/lib/projects/caps";
import { MeetingNotePage } from "@/components/projects/meeting-note-page";

// Concrete route — takes precedence over the sibling [[...section]] catch-all.
// Full-page view/edit of one "ประชุม" note entry (stored in the project notes blob).
export const dynamic = "force-dynamic";

export default async function ProjectMeetingNotePage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  const project = await prisma.project.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      notes: true,
      ownerId: true,
      members: { select: { id: true } },
      boardManagers: { select: { id: true } },
      memberPerms: true,
      tabVisibility: true,
    },
  });
  if (!project) notFound();

  const userId = session.user.id;
  const role = session.user.role;
  if (!canSeeTab(project, userId, role, "note")) redirect(`/projects/${slug}`);
  const canEdit = getEffectiveCaps(project, userId, role).has("doc.edit");

  // Verify the entry exists, else bounce back to the note tab.
  let exists = false;
  try {
    const obj = project.notes ? JSON.parse(project.notes) : {};
    const arr = obj && typeof obj === "object" && obj.meeting ? JSON.parse(obj.meeting) : [];
    exists = Array.isArray(arr) && arr.some((e: { id?: string }) => e?.id === id);
  } catch {}
  if (!exists) redirect(`/projects/${slug}/note`);

  return (
    <MeetingNotePage
      projectId={project.id}
      slug={project.slug}
      projectName={project.name}
      notesValue={project.notes}
      entryId={id}
      canEdit={canEdit}
    />
  );
}
