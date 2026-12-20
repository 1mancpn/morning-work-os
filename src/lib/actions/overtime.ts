"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { linePush } from "@/lib/integrations/line";
import { APP_URL, HR_EMAILS as HR_EMAIL_SET } from "@/lib/site-config";

const HR_EMAILS = [...HR_EMAIL_SET];

const submitSchema = z.object({
  date: z.string().min(1),
  hours: z.number().positive().max(24),
  reason: z.string().trim().min(1, "กรุณาระบุเหตุผล").max(500),
});

export async function submitOvertime(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = submitSchema.parse(input);
  const date = new Date(data.date);

  const ot = await prisma.overtimeRequest.create({
    data: { userId: session.user.id, date, hours: data.hours, reason: data.reason },
  });

  const admins = await prisma.user.findMany({
    where: { active: true, OR: [{ role: { in: ["CEO", "ADMIN"] } }, { email: { in: HR_EMAILS } }] },
  });
  const dateStr = data.date.slice(0, 10);
  for (const admin of admins) {
    await prisma.notification.create({
      data: {
        userId: admin.id, channel: "IN_APP", status: "PENDING",
        subject: "คำขอโอที",
        body: `${session.user.name ?? session.user.email} ขอโอที ${data.hours} ชม. (${dateStr})`,
        payload: { overtimeId: ot.id },
      },
    });
    if (admin.lineUserId) {
      try {
        await linePush(
          admin.lineUserId,
          `⏱️ คำขอโอทีใหม่\n\n${session.user.name ?? session.user.email}\nวันที่: ${dateStr}\nชั่วโมง: ${data.hours} ชม.\nเหตุผล: ${data.reason}\n\n→ ${APP_URL}/admin/approvals`,
          { force: true },
        );
      } catch {}
    }
  }

  revalidatePath("/leave");
  revalidatePath("/admin/approvals");
  revalidatePath("/", "layout");
  return ot;
}

export async function approveOvertime(id: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const ot = await prisma.overtimeRequest.update({
    where: { id },
    data: { status: "APPROVED", approvedBy: session.user.id, approvedAt: new Date() },
    include: { user: { select: { lineUserId: true } } },
  });
  if (ot.user.lineUserId) {
    try { await linePush(ot.user.lineUserId, `✅ คำขอโอที ${ot.hours} ชม. (${ot.date.toISOString().slice(0, 10)}) ได้รับการอนุมัติแล้ว`); } catch {}
  }
  revalidatePath("/admin/approvals");
  revalidatePath("/leave");
  revalidatePath("/", "layout");
}

export async function rejectOvertime(id: string, reason: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const ot = await prisma.overtimeRequest.update({
    where: { id },
    data: { status: "REJECTED", rejectedReason: reason, approvedBy: session.user.id, approvedAt: new Date() },
    include: { user: { select: { lineUserId: true } } },
  });
  if (ot.user.lineUserId) {
    try { await linePush(ot.user.lineUserId, `❌ คำขอโอทีไม่ผ่านการอนุมัติ\nเหตุผล: ${reason}`); } catch {}
  }
  revalidatePath("/admin/approvals");
  revalidatePath("/leave");
  revalidatePath("/", "layout");
}

export async function cancelOvertime(id: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const ot = await prisma.overtimeRequest.findUnique({ where: { id }, select: { userId: true } });
  if (!ot || ot.userId !== session.user.id) throw new Error("Forbidden");
  await prisma.overtimeRequest.update({ where: { id }, data: { status: "CANCELLED" } });
  revalidatePath("/leave");
  revalidatePath("/admin/approvals");
  revalidatePath("/", "layout");
}
