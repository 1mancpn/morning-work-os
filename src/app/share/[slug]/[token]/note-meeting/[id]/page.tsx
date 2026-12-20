import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ShareMeetingNote } from "@/components/share/share-meeting-note";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: "บันทึกการประชุม · แชร์", robots: { index: false, follow: false } };
}

// Public, login-free view of a single "ประชุม" note entry, gated by a project share token.
export default async function ShareMeetingNotePage({ params }: { params: Promise<{ slug: string; token: string; id: string }> }) {
  const { token, id } = await params;

  const share = await prisma.projectShare.findUnique({
    where: { token },
    select: { revokedAt: true, projectId: true },
  });
  if (!share || share.revokedAt) notFound();

  const project = await prisma.project.findUnique({
    where: { id: share.projectId },
    select: { name: true, logoUrl: true, color: true, notes: true },
  });
  if (!project) notFound();

  let entry: { title: string; date: string; content: string; mode?: string | null } | null = null;
  try {
    const obj = project.notes ? JSON.parse(project.notes) : {};
    const arr = obj && typeof obj === "object" && obj.meeting ? JSON.parse(obj.meeting) : [];
    const e = Array.isArray(arr) ? arr.find((x: { id?: string }) => x?.id === id) : null;
    if (e) entry = { title: e.title ?? "", date: e.date ?? "", content: e.content ?? "", mode: e.mode ?? null };
  } catch {}
  if (!entry) notFound();

  return (
    <ShareMeetingNote
      projectName={project.name}
      logo={project.logoUrl}
      color={project.color}
      title={entry.title}
      date={entry.date}
      content={entry.content}
      mode={entry.mode}
    />
  );
}
