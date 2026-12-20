"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { issueLineLinkCode } from "@/lib/integrations/line-link";
import { linePush } from "@/lib/integrations/line";
import { APP_URL } from "@/lib/site-config";

const profileSchema = z.object({
  position: z.string().min(1).max(80),
  department: z.string().min(1).max(80),
  phone: z.string().regex(/^\d{9,15}$/, "เบอร์โทรต้องเป็นตัวเลข 9-15 หลัก"),
  bio: z.string().max(500).optional().nullable(),
  startDate: z.string().optional().nullable(),
  birthday: z.string().min(1),
});

export async function saveOnboardingProfile(input: unknown) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");
  const data = profileSchema.parse(input);

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      position: data.position,
      department: data.department,
      phone: data.phone,
      bio: data.bio || null,
      startDate: data.startDate ? new Date(data.startDate) : null,
      birthday: new Date(data.birthday),
    },
  });

  await prisma.auditLog.create({
    data: { userId: session.user.id, action: "onboarding.profile_saved", entity: "user", entityId: session.user.id },
  });

  revalidatePath("/onboarding");
}

export async function regenerateLineCode() {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");
  const code = await issueLineLinkCode(session.user.id, { lineUserId: null });
  revalidatePath("/onboarding");
  return code;
}

export async function requestApproval() {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) throw new Error("Not found");
  if (user.status !== "PENDING") throw new Error("ไม่อยู่ในสถานะ PENDING");
  if (!user.position) throw new Error("กรุณากรอกข้อมูลโปรไฟล์ก่อน");

  await prisma.user.update({
    where: { id: user.id },
    data: { approvalRequestedAt: new Date() },
  });

  await prisma.auditLog.create({
    data: { userId: session.user.id, action: "onboarding.approval_requested", entity: "user", entityId: session.user.id },
  });

  // Confirmation LINE message to the user (if linked)
  if (user.lineUserId) {
    try {
      await linePush(
        user.lineUserId,
        `✅ ส่งคำขออนุมัติสำเร็จ\n\n` +
          `สวัสดี ${user.name ?? ""}!\n` +
          `เราได้รับคำขอของคุณแล้ว และกำลังรอการอนุมัติจาก Admin\n\n` +
          `เมื่ออนุมัติแล้วระบบจะส่งข้อความแจ้งอีกครั้ง ✨`,
      );
      await prisma.notification.create({
        data: {
          userId: user.id,
          channel: "LINE",
          status: "SENT",
          subject: "คำขออนุมัติส่งแล้ว",
          body: "รอการอนุมัติจาก Admin",
          sentAt: new Date(),
        },
      });
    } catch (e) {
      console.error("LINE notify user fail:", e);
    }
  }

  // Notify all CEO/ADMIN — in-app + LINE (if they linked)
  const admins = await prisma.user.findMany({
    where: { role: { in: ["CEO", "ADMIN"] }, active: true },
  });
  for (const admin of admins) {
    await prisma.notification.create({
      data: {
        userId: admin.id,
        channel: "IN_APP",
        status: "PENDING",
        subject: "พนักงานใหม่รอ approve",
        body: `${user.name ?? user.email} ยื่นคำขอเข้าใช้งาน — ${user.position ?? ""}`,
        payload: { type: "approval_request", pendingUserId: user.id },
      },
    });
    if (admin.lineUserId) {
      try {
        await linePush(
          admin.lineUserId,
          `🔔 มีพนักงานใหม่รออนุมัติ\n\n` +
            `${user.name ?? user.email}\n` +
            `ตำแหน่ง: ${user.position ?? "-"}\n` +
            `แผนก: ${user.department ?? "-"}\n\n` +
            `→ ${APP_URL}/admin/approvals`,
        );
      } catch (e) {
        console.error("LINE notify admin fail:", e);
      }
    }
  }

  revalidatePath("/onboarding");
  revalidatePath("/admin/approvals");
  revalidatePath("/", "layout");
}
