import { prisma } from "@/lib/prisma";

// Plain server util (NOT a server action) — shared by project/board actions to drop a
// bell notification for people newly selected into a project / project role. Callers
// must already have authorized the change; this only writes the notification rows.
export async function notifyProjectSelection(opts: { userIds: string[]; actorId: string; actorName: string; projectName: string; slug: string; subject: string; verb: string }) {
  const ids = [...new Set(opts.userIds)].filter((id) => id && id !== opts.actorId);
  if (ids.length === 0) return;
  try {
    await prisma.notification.createMany({
      data: ids.map((userId) => ({
        userId,
        channel: "IN_APP" as const,
        status: "PENDING" as const,
        subject: opts.subject,
        body: `${opts.actorName} ${opts.verb} ${opts.projectName}`,
        payload: { projectSlug: opts.slug },
      })),
    });
  } catch {}
}
