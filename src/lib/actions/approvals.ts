"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { linePush } from "@/lib/integrations/line";
import { sendMail } from "@/lib/integrations/mail";
import { APP_URL } from "@/lib/site-config";

async function requireAdmin() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  return session.user;
}

export async function approveUser(userId: string, opts?: { role?: "EMPLOYEE" | "MANAGER"; teamId?: string | null }) {
  const admin = await requireAdmin();
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      status: "APPROVED",
      active: true,
      approvedAt: new Date(),
      approvedBy: admin.id,
      role: opts?.role ?? undefined,
      teamId: opts?.teamId ?? undefined,
      rejectedReason: null,
    },
  });

  await prisma.auditLog.create({
    data: { userId: admin.id, action: "admin.user.approve", entity: "user", entityId: userId, metadata: { role: opts?.role } },
  });

  // Notify via LINE
  if (user.lineUserId) {
    try {
      await linePush(
        user.lineUserId,
        `🎉 บัญชีของคุณได้รับการอนุมัติแล้ว\n\nเข้าใช้งานระบบได้ที่:\n${APP_URL}/dashboard`,
      );
    } catch (e) {
      console.error("LINE notify fail", e);
    }
  }

  // Notify via Email
  try {
    await sendMail({
      to: user.email,
      subject: "🎉 ยินดีต้อนรับสู่ Morning",
      html: approvalEmailHtml(user.name ?? user.email),
    });
  } catch (e) {
    console.error("Email notify fail", e);
  }

  await prisma.notification.createMany({
    data: [
      {
        userId: user.id,
        channel: "LINE",
        status: user.lineUserId ? "SENT" : "FAILED",
        subject: "Approved",
        body: "บัญชีของคุณได้รับการอนุมัติแล้ว",
        sentAt: user.lineUserId ? new Date() : null,
      },
      {
        userId: user.id,
        channel: "EMAIL",
        status: "SENT",
        subject: "ยินดีต้อนรับสู่ Morning",
        body: "บัญชีของคุณได้รับการอนุมัติแล้ว",
        sentAt: new Date(),
      },
    ],
  });

  revalidatePath("/admin/approvals");
  revalidatePath("/ceo/teams");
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
  await prisma.session.deleteMany({ where: { userId } });

  await prisma.auditLog.create({
    data: { userId: admin.id, action: "admin.user.reject", entity: "user", entityId: userId, metadata: { reason } },
  });

  try {
    if (user.lineUserId) await linePush(user.lineUserId, `❌ คำขอใช้งานไม่ได้รับอนุมัติ\nเหตุผล: ${reason}`);
  } catch {}
  try {
    await sendMail({
      to: user.email,
      subject: "Morning — คำขอใช้งานไม่ได้รับอนุมัติ",
      html: `<p>เรียนคุณ ${user.name ?? user.email}</p><p>ขอแจ้งว่าคำขอของคุณไม่ผ่านการอนุมัติ</p><p><b>เหตุผล:</b> ${reason}</p><p>กรุณาติดต่อผู้ดูแลระบบเพื่อสอบถามเพิ่มเติม</p>`,
    });
  } catch {}

  revalidatePath("/admin/approvals");
  revalidatePath("/", "layout");
}

function approvalEmailHtml(name: string) {
  return `
  <div style="font-family:Inter,system-ui,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#0a0a0a;color:#fafafa;border-radius:12px">
    <h1 style="font-size:24px;font-weight:600;margin:0 0 8px">🎉 ยินดีต้อนรับสู่ Morning</h1>
    <p style="color:#a1a1aa;margin:0 0 16px">เรียนคุณ ${name}</p>
    <p style="line-height:1.6">บัญชีของคุณได้รับการอนุมัติจากผู้ดูแลระบบแล้ว พร้อมใช้งานระบบ Morning เพื่อจัดการงานประจำวันของคุณได้แล้ว</p>
    <div style="margin:24px 0">
      <a href="${APP_URL}/dashboard" style="display:inline-block;background:#fafafa;color:#0a0a0a;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">เข้าสู่ระบบ →</a>
    </div>
    <p style="color:#71717a;font-size:13px;margin-top:32px">ถ้ามีคำถาม ติดต่อทีมสนับสนุนได้ทุกเมื่อ</p>
  </div>`;
}
