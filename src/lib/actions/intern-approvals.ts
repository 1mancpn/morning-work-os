"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { internPrisma as prisma } from "@/lib/intern-prisma";
import { actionSession } from "@/lib/auth-guard";
import { linePush } from "@/lib/integrations/line";
import { resolveInternUserId } from "@/lib/internship/user-resolver";
import { INTERN_APP_URL } from "@/lib/site-config";

async function requireAdmin() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const internUserId = await resolveInternUserId(session.user.id);
  return { ...session.user, internUserId };
}

export async function approveUser(userId: string) {
  const admin = await requireAdmin();
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      status: "APPROVED",
      active: true,
      approvedAt: new Date(),
      approvedBy: admin.internUserId,
      rejectedReason: null,
    },
  });

  if (user.role === "INTERN") {
    await prisma.internship.upsert({
      where: { internId: userId },
      create: { internId: userId },
      update: {},
    });
  }

  await prisma.auditLog.create({
    data: {
      userId: admin.internUserId,
      action: "admin.user.approve",
      entity: "user",
      entityId: userId,
    },
  });

  // Notify via LINE
  if (user.lineUserId) {
    try {
      await linePush(
        user.lineUserId,
        `🎉 บัญชีของคุณได้รับการอนุมัติแล้ว\n\nเข้าใช้งานระบบได้ที่:\n${INTERN_APP_URL}/dashboard`,
      );
    } catch (e) {
      console.error("LINE notify fail", e);
    }
  }

  await prisma.notification.create({
    data: {
      userId: user.id,
      channel: "LINE",
      status: user.lineUserId ? "SENT" : "FAILED",
      subject: "อนุมัติแล้ว",
      body: "บัญชีของคุณได้รับการอนุมัติแล้ว",
      sentAt: user.lineUserId ? new Date() : null,
    },
  });

  revalidatePath("/internship/approvals");
  revalidatePath(`/internship/interns/${userId}`);
  revalidatePath("/internship");
  revalidatePath("/", "layout");
}

const rejectSchema = z.object({
  userId: z.string(),
  reason: z.string().min(1).max(500),
});

export async function rejectUser(input: unknown) {
  const admin = await requireAdmin();
  const { userId, reason } = rejectSchema.parse(input);
  const user = await prisma.user.update({
    where: { id: userId },
    data: { status: "REJECTED", active: false, rejectedReason: reason },
  });

  await prisma.auditLog.create({
    data: {
      userId: admin.internUserId,
      action: "admin.user.reject",
      entity: "user",
      entityId: userId,
      metadata: { reason },
    },
  });

  if (user.lineUserId) {
    try {
      await linePush(
        user.lineUserId,
        `❌ คำขอใช้งานไม่ได้รับอนุมัติ\nเหตุผล: ${reason}`,
      );
    } catch {}
  }

  revalidatePath("/internship/approvals");
  revalidatePath(`/internship/interns/${userId}`);
  revalidatePath("/", "layout");
}

export async function ensureInternshipForUser(userId: string) {
  const admin = await requireAdmin();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, internship: { select: { id: true } } },
  });
  if (!user) throw new Error("ไม่พบผู้ใช้");
  if (user.role !== "INTERN") throw new Error("ผู้ใช้ไม่ใช่ INTERN");
  if (user.internship) return { created: false, internshipId: user.internship.id };

  const created = await prisma.internship.create({ data: { internId: userId } });

  await prisma.auditLog.create({
    data: {
      userId: admin.internUserId,
      action: "admin.internship.bootstrap",
      entity: "internship",
      entityId: created.id,
    },
  });

  revalidatePath(`/internship/interns/${userId}`);
  revalidatePath("/internship");
  return { created: true, internshipId: created.id };
}
