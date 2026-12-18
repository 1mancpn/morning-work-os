"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { LeaveType, LeaveStatus } from "@prisma/client";
import { linePush } from "@/lib/integrations/line";
import { APP_URL, HR_EMAILS as HR_EMAIL_SET } from "@/lib/site-config";

const TYPE_INFO: Record<LeaveType, { label: string; emoji: string }> = {
  VACATION: { label: "ลาพักผ่อน", emoji: "🏖️" },
  SICK: { label: "ลาป่วย", emoji: "🤒" },
  PERSONAL: { label: "ลากิจ", emoji: "📝" },
};

const HR_EMAILS = [...HR_EMAIL_SET];

const submitSchema = z.object({
  type: z.nativeEnum(LeaveType),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  halfDay: z.boolean().default(false),
  reason: z.string().trim().min(1, "กรุณาระบุเหตุผล").max(500),
  emoji: z.string().max(8).optional().nullable(),
});

export async function submitLeave(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = submitSchema.parse(input);
  const info = TYPE_INFO[data.type];

  const startDate = new Date(data.startDate);
  const endDate = new Date(data.endDate);
  if (endDate < startDate) {
    throw new Error("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม");
  }

  const leave = await prisma.leaveRequest.create({
    data: {
      userId: session.user.id,
      type: data.type,
      startDate,
      endDate,
      halfDay: data.halfDay,
      reason: data.reason,
      emoji: data.emoji || info.emoji,
    },
  });

  // Notify CEO + HR only (ตามคำสั่ง: ไลน์ลาแจ้งหา HR/CEO พอ — ไม่รวม ADMIN ทั่วไป).
  // Every recipient gets BOTH an in-app notification AND a LINE push (if linked).
  const admins = await prisma.user.findMany({
    where: {
      active: true,
      OR: [{ role: "CEO" }, { email: { in: HR_EMAILS } }],
    },
  });
  for (const admin of admins) {
    await prisma.notification.create({
      data: {
        userId: admin.id,
        channel: "IN_APP",
        status: "PENDING",
        subject: "คำขอลา",
        body: `${session.user.name ?? session.user.email} ขอลา${info.label} (${data.startDate}${data.startDate !== data.endDate ? ` - ${data.endDate}` : ""})`,
        payload: { leaveId: leave.id },
      },
    });
    if (admin.lineUserId) {
      try {
        // force: คำขอลาเป็น LINE เดียวที่ยังส่งอยู่ (ถึง CEO/HR) แม้ปิด LINE พนักงานทั้งระบบ
        await linePush(
          admin.lineUserId,
          `${info.emoji} คำขอลาใหม่\n\n` +
            `${session.user.name ?? session.user.email}\n` +
            `ประเภท: ${info.label}\n` +
            `วันที่: ${data.startDate}${data.startDate !== data.endDate ? ` - ${data.endDate}` : ""}\n` +
            `เหตุผล: ${data.reason}\n` +
            `\n→ ${APP_URL}/admin/leaves`,
          { force: true },
        );
      } catch {}
    }
  }

  revalidatePath("/leave");
  revalidatePath("/admin/leaves");
  revalidatePath("/admin/approvals");
  revalidatePath("/calendar");
  // Invalidate layout-level cache so sidebar badge count refreshes
  revalidatePath("/", "layout");
  return leave;
}

export async function approveLeave(id: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const leave = await prisma.leaveRequest.update({
    where: { id },
    data: { status: "APPROVED", approvedBy: session.user.id, approvedAt: new Date() },
    include: { user: { select: { name: true, email: true, lineUserId: true } } },
  });
  const info = TYPE_INFO[leave.type];
  if (leave.user.lineUserId) {
    try {
      await linePush(
        leave.user.lineUserId,
        `✅ คำขอลา${info.label}ของคุณได้รับการอนุมัติแล้ว\n` +
          `วันที่: ${leave.startDate.toISOString().slice(0, 10)}${leave.startDate.getTime() !== leave.endDate.getTime() ? ` - ${leave.endDate.toISOString().slice(0, 10)}` : ""}`,
      );
    } catch {}
  }
  revalidatePath("/admin/leaves");
  revalidatePath("/admin/approvals");
  revalidatePath("/leave");
  revalidatePath("/calendar");
  revalidatePath("/", "layout");
}

export async function rejectLeave(id: string, reason: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const leave = await prisma.leaveRequest.update({
    where: { id },
    data: { status: "REJECTED", rejectedReason: reason, approvedBy: session.user.id, approvedAt: new Date() },
    include: { user: { select: { lineUserId: true } } },
  });
  if (leave.user.lineUserId) {
    try {
      await linePush(leave.user.lineUserId, `❌ คำขอลาไม่ผ่านการอนุมัติ\nเหตุผล: ${reason}`);
    } catch {}
  }
  revalidatePath("/admin/leaves");
  revalidatePath("/admin/approvals");
  revalidatePath("/leave");
  revalidatePath("/", "layout");
}

export async function cancelLeave(id: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const leave = await prisma.leaveRequest.findUnique({ where: { id } });
  if (!leave || leave.userId !== session.user.id) throw new Error("Forbidden");
  await prisma.leaveRequest.update({ where: { id }, data: { status: "CANCELLED" } });
  revalidatePath("/leave");
  revalidatePath("/admin/leaves");
  revalidatePath("/admin/approvals");
  revalidatePath("/calendar");
  revalidatePath("/", "layout");
}
