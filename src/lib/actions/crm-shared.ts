// helper ร่วมของ action CRM — ไฟล์นี้ "ไม่ใช่" use server (export ค่าที่ไม่ใช่ async ได้)
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { canAccessCrm } from "@/lib/crm-access";

// CRM เห็น/แก้ได้: CEO ทุกคน + allowlist (canAccessCrm)
export async function requireCrm() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!canAccessCrm(session.user)) throw new Error("ไม่มีสิทธิ์");
  return session.user;
}

// ISO date string ที่ parse ได้จริง (กัน Invalid Date → Prisma 500)
export const dateStr = z
  .string()
  .refine((s) => !Number.isNaN(new Date(s).getTime()), "วันที่ไม่ถูกต้อง")
  .optional()
  .nullable();
export const toDate = (s?: string | null) => (s ? new Date(s) : null);

type NotifyArgs = {
  userIds: (string | null | undefined)[];
  actorId: string;
  subject: string;
  body: string;
  type: string;
  payload?: Record<string, unknown>;
};

// เด้งกระดิ่ง IN_APP — ตัดคนที่กดเอง + ซ้ำ, no-op ถ้าว่าง, ไม่ throw
export async function notifyCrm({ userIds, actorId, subject, body, type, payload }: NotifyArgs) {
  const ids = [...new Set(userIds.filter((x): x is string => !!x))].filter((id) => id !== actorId);
  if (ids.length === 0) return;
  try {
    await prisma.notification.createMany({
      data: ids.map((userId) => ({
        userId,
        channel: "IN_APP" as const,
        status: "PENDING" as const,
        subject,
        body,
        payload: { type, ...payload },
      })),
    });
  } catch {}
}

export function revalidateCrm(...paths: string[]) {
  for (const p of paths) revalidatePath(p);
}
