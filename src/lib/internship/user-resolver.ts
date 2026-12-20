import { internPrisma } from "@/lib/intern-prisma";
import { prisma as morningPrisma } from "@/lib/prisma";

/**
 * Morning's session.user.id is NOT a valid FK in intern_app.User.
 * Resolve to intern_app User id by email match. If no matching record exists,
 * auto-provision an intern_app User mirroring the Morning user so authored
 * records (comments, reviews, evaluations) are attributed to the real actor
 * instead of a shared fallback admin.
 */
export async function resolveInternUserId(morningUserId: string): Promise<string> {
  const me = await morningPrisma.user.findUnique({
    where: { id: morningUserId },
    select: { email: true, name: true, image: true, role: true, lineUserId: true },
  });
  if (!me?.email) {
    throw new Error("ไม่พบ user ใน Morning DB สำหรับใช้งาน");
  }

  const internRole = me.role === "CEO" || me.role === "ADMIN" ? "ADMIN" : "EMPLOYEE";

  // Prefer matching by lineUserId — the same person may have a LINE-provisioned
  // intern_app account (synthetic *@INTERN_LINE_EMAIL_DOMAIN email) that
  // wouldn't match by Morning email. Falling back to email avoids creating a
  // duplicate intern_app User when both records refer to the same human.
  const byLine = me.lineUserId
    ? await internPrisma.user.findFirst({
        where: { lineUserId: me.lineUserId },
        select: { id: true },
      })
    : null;

  if (byLine) {
    await internPrisma.user.update({
      where: { id: byLine.id },
      data: {
        name: me.name ?? null,
        image: me.image ?? null,
        // Clear stale nickname so display falls back to the real name.
        nickname: null,
      },
    });
    return byLine.id;
  }

  // Upsert so the intern_app User's display name/image stay in sync with the
  // current Morning user. Without this, comments would show whatever name was
  // captured the first time the user was auto-provisioned.
  const upserted = await internPrisma.user.upsert({
    where: { email: me.email },
    update: {
      name: me.name ?? null,
      image: me.image ?? null,
    },
    create: {
      email: me.email,
      name: me.name ?? null,
      image: me.image ?? null,
      role: internRole,
      status: "APPROVED",
      active: true,
    },
    select: { id: true },
  });
  return upserted.id;
}
