import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

export async function markAllAnnouncementsRead(userId: string, ids: string[]) {
  if (ids.length === 0) return;
  // Defense-in-depth: re-check the session and only ever mark reads for the
  // logged-in user, even if this helper is later turned into a Server Action.
  const session = await actionSession();
  if (!session?.user || session.user.id !== userId) return;
  await prisma.announcementRead.createMany({
    data: ids.map((announcementId) => ({ userId, announcementId })),
    skipDuplicates: true,
  });
}
