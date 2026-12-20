"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { SupportStatus, SupportPriority } from "@prisma/client";
import { SUPPORT_CATEGORY_ORDER, SUPPORT_CHANNEL_ORDER, SUPPORT_STATUS_META } from "@/lib/crm/crm-meta";
import { computeSlaDeadlines } from "@/lib/crm/sla";
import { requireCrm, notifyCrm, revalidateCrm } from "@/lib/actions/crm-shared";

const caseSchema = z.object({
  subject: z.string().trim().min(1).max(300),
  description: z.string().trim().max(20000).optional().nullable(),
  category: z.string().trim().refine((s) => SUPPORT_CATEGORY_ORDER.includes(s), "หมวดไม่ถูกต้อง"),
  channel: z.string().trim().refine((s) => SUPPORT_CHANNEL_ORDER.includes(s), "ช่องทางไม่ถูกต้อง"),
  priority: z.nativeEnum(SupportPriority),
  customerId: z.string().optional().nullable(),
  contactId: z.string().optional().nullable(),
  assigneeId: z.string().optional().nullable(),
});

// คำนวณ deadline SLA จากนโยบายตาม priority (ถ้ามี policy)
async function slaFor(priority: SupportPriority, from: Date) {
  const policy = await prisma.slaPolicy.findUnique({ where: { priority } });
  if (!policy || !policy.isActive) return { firstResponseDue: null, resolutionDue: null };
  return computeSlaDeadlines(from, policy);
}

export async function createCase(input: unknown) {
  const user = await requireCrm();
  const d = caseSchema.parse(input);
  const now = new Date();
  const sla = await slaFor(d.priority, now);
  const item = await prisma.supportCase.create({
    data: {
      subject: d.subject,
      description: d.description || null,
      category: d.category,
      channel: d.channel,
      priority: d.priority,
      customerId: d.customerId || null,
      contactId: d.contactId || null,
      assigneeId: d.assigneeId || null,
      firstResponseDue: sla.firstResponseDue,
      resolutionDue: sla.resolutionDue,
      createdById: user.id,
    },
  });
  await notifyCrm({ userIds: [d.assigneeId], actorId: user.id, subject: "คุณได้รับมอบหมายเคสซัพพอร์ต", body: d.subject, type: "crm_case", payload: { caseId: item.id } });
  revalidateCrm("/crm/support", "/crm");
  return { ok: true, id: item.id };
}

export async function updateCase(id: string, input: unknown) {
  const user = await requireCrm();
  const d = caseSchema.parse(input);
  const before = await prisma.supportCase.findUnique({ where: { id }, select: { priority: true, assigneeId: true, createdAt: true } });
  // เปลี่ยน priority → คำนวณ SLA ใหม่จากเวลาสร้างเดิม
  let sla: { firstResponseDue: Date | null; resolutionDue: Date | null } | null = null;
  if (before && d.priority !== before.priority) sla = await slaFor(d.priority, before.createdAt);
  await prisma.supportCase.update({
    where: { id },
    data: {
      subject: d.subject,
      description: d.description || null,
      category: d.category,
      channel: d.channel,
      priority: d.priority,
      customerId: d.customerId || null,
      contactId: d.contactId || null,
      assigneeId: d.assigneeId || null,
      ...(sla ? { firstResponseDue: sla.firstResponseDue, resolutionDue: sla.resolutionDue, slaBreached: false } : {}),
    },
  });
  if (d.assigneeId && d.assigneeId !== before?.assigneeId) {
    await notifyCrm({ userIds: [d.assigneeId], actorId: user.id, subject: "คุณได้รับมอบหมายเคสซัพพอร์ต", body: d.subject, type: "crm_case", payload: { caseId: id } });
  }
  revalidateCrm(`/crm/support/${id}`, "/crm/support", "/crm");
  return { ok: true, id };
}

export async function setCaseStatus(id: string, status: unknown) {
  const user = await requireCrm();
  const s = z.nativeEnum(SupportStatus).parse(status);
  const before = await prisma.supportCase.findUnique({ where: { id }, select: { assigneeId: true, subject: true, firstRespondedAt: true } });
  const now = new Date();
  await prisma.supportCase.update({
    where: { id },
    data: {
      status: s,
      // OPEN ครั้งแรก = นับเป็น first response ถ้ายังไม่เคยตอบ
      firstRespondedAt: s !== "NEW" && !before?.firstRespondedAt ? now : undefined,
      resolvedAt: s === "RESOLVED" ? now : s === "NEW" || s === "OPEN" || s === "PENDING" ? null : undefined,
      closedAt: s === "CLOSED" ? now : undefined,
    },
  });
  if (before) {
    await notifyCrm({ userIds: [before.assigneeId], actorId: user.id, subject: "เคสเปลี่ยนสถานะ", body: `"${before.subject}" → ${SUPPORT_STATUS_META[s].label}`, type: "crm_case", payload: { caseId: id } });
  }
  revalidateCrm(`/crm/support/${id}`, "/crm/support", "/crm");
  return { ok: true };
}

export async function markFirstResponse(id: string) {
  await requireCrm();
  await prisma.supportCase.update({ where: { id }, data: { firstRespondedAt: new Date() } });
  revalidateCrm(`/crm/support/${id}`, "/crm/support");
  return { ok: true };
}

export async function deleteCase(id: string) {
  await requireCrm();
  await prisma.supportCase.delete({ where: { id } });
  revalidateCrm("/crm/support", "/crm");
  return { ok: true };
}
