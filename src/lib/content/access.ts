import { prisma } from "@/lib/prisma";

// Content is a shared team board, so ordinary edits stay open to every
// approved user. Actions that destroy work or speak for the company in public
// (delete, caption, schedule / post to the Facebook Page) need either a
// manager role or a person named on the card.
export const CONTENT_MANAGER_ROLES = ["CEO", "ADMIN", "MANAGER"];

type Actor = { id: string; role: string };

export function isContentManager(user: Actor) {
  return CONTENT_MANAGER_ROLES.includes(user.role);
}

export async function requireContentOwner(contentItemId: string, user: Actor) {
  if (isContentManager(user)) return;
  const item = await prisma.contentItem.findUnique({
    where: { id: contentItemId },
    select: { createdById: true, responsibleId: true, doerId: true, reviewerId: true, posterId: true },
  });
  if (!item) throw new Error("ไม่พบคอนเทนต์");
  const people = [item.createdById, item.responsibleId, item.doerId, item.reviewerId, item.posterId];
  if (!people.includes(user.id)) throw new Error("ไม่มีสิทธิ์ — เฉพาะคนที่อยู่บนการ์ดหรือหัวหน้า");
}

export function requireContentManager(user: Actor) {
  if (!isContentManager(user)) throw new Error("ไม่มีสิทธิ์ — เฉพาะหัวหน้า/แอดมิน");
}
