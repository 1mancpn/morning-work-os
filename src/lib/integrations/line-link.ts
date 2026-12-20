import { prisma } from "@/lib/prisma";
import { generateCode } from "@/lib/crypto";

/**
 * LINE account-link codes are 6 digits, so on their own they are guessable.
 * Linking a LINE account lets that LINE user sign in through LIFF as the
 * Morning user, so we bound both the lifetime of a code and how fast anyone
 * can guess. No schema change: issue time and failed attempts are recorded in
 * AuditLog (indexed on entity + entityId).
 */
export const LINE_CODE_TTL_MS = 24 * 60 * 60 * 1000;
const PER_SENDER_LIMIT = 5; // failed tries per LINE user per window
const GLOBAL_LIMIT = 50; // failed tries across all senders per window
const WINDOW_MS = 60 * 60 * 1000;

export async function issueLineLinkCode(userId: string, extra?: { lineUserId?: null }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateCode(6);
    try {
      await prisma.user.update({ where: { id: userId }, data: { lineLinkCode: code, ...extra } });
    } catch (e) {
      if ((e as { code?: string }).code === "P2002") continue; // unique collision, retry
      throw e;
    }
    await prisma.auditLog.create({
      data: { userId, action: "line.code_issued", entity: "user", entityId: userId },
    });
    return code;
  }
  throw new Error("Could not issue LINE link code");
}

/** True when the user's current code was issued within the TTL. */
export async function isLineLinkCodeFresh(userId: string) {
  const issued = await prisma.auditLog.findFirst({
    where: {
      entity: "user",
      entityId: userId,
      action: "line.code_issued",
      createdAt: { gte: new Date(Date.now() - LINE_CODE_TTL_MS) },
    },
    select: { id: true },
  });
  return !!issued;
}

export async function lineLinkAttemptsExceeded(lineUserId: string) {
  const since = new Date(Date.now() - WINDOW_MS);
  const [mine, all] = await Promise.all([
    prisma.auditLog.count({
      where: { entity: "line", entityId: lineUserId, action: "line.link_failed", createdAt: { gte: since } },
    }),
    prisma.auditLog.count({ where: { action: "line.link_failed", createdAt: { gte: since } } }),
  ]);
  return mine >= PER_SENDER_LIMIT || all >= GLOBAL_LIMIT;
}

export async function recordLineLinkFailure(lineUserId: string, reason: string) {
  await prisma.auditLog.create({
    data: { action: "line.link_failed", entity: "line", entityId: lineUserId, metadata: { reason } },
  });
}
