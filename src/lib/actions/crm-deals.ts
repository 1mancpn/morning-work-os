"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { DealOutcome } from "@prisma/client";
import { SOURCE_ORDER, LOST_REASON_ORDER, DEAL_OUTCOME_META } from "@/lib/crm/crm-meta";
import { requireCrm, notifyCrm, revalidateCrm, dateStr, toDate } from "@/lib/actions/crm-shared";

const dealSchema = z.object({
  title: z.string().trim().min(1).max(200),
  customerId: z.string().min(1),
  stageId: z.string().min(1),
  amount: z.coerce.number().min(0).max(9_999_999_999).optional(),
  probability: z.coerce.number().int().min(0).max(100).optional().nullable(),
  expectedClose: dateStr,
  source: z.string().trim().refine((s) => SOURCE_ORDER.includes(s), "ช่องทางไม่ถูกต้อง"),
  note: z.string().trim().max(20000).optional().nullable(),
  ownerId: z.string().optional().nullable(),
});

async function stageProbability(stageId: string): Promise<number> {
  const st = await prisma.pipelineStage.findUnique({ where: { id: stageId }, select: { probability: true } });
  return st?.probability ?? 0;
}

export async function createDeal(input: unknown) {
  const user = await requireCrm();
  const d = dealSchema.parse(input);
  const probability = d.probability ?? (await stageProbability(d.stageId));
  const item = await prisma.deal.create({
    data: {
      title: d.title,
      customerId: d.customerId,
      stageId: d.stageId,
      amount: d.amount ?? 0,
      probability,
      expectedClose: toDate(d.expectedClose),
      source: d.source,
      note: d.note || null,
      ownerId: d.ownerId || null,
      createdById: user.id,
    },
  });
  await notifyCrm({ userIds: [d.ownerId], actorId: user.id, subject: "คุณได้รับมอบหมายดีล", body: d.title, type: "crm_deal", payload: { dealId: item.id } });
  revalidateCrm("/crm/deals", "/crm");
  return { ok: true, id: item.id };
}

export async function updateDeal(id: string, input: unknown) {
  const user = await requireCrm();
  const d = dealSchema.parse(input);
  const before = await prisma.deal.findUnique({ where: { id }, select: { ownerId: true } });
  await prisma.deal.update({
    where: { id },
    data: {
      title: d.title,
      customerId: d.customerId,
      stageId: d.stageId,
      amount: d.amount ?? 0,
      probability: d.probability ?? undefined,
      expectedClose: toDate(d.expectedClose),
      source: d.source,
      note: d.note || null,
      ownerId: d.ownerId || null,
    },
  });
  if (d.ownerId && d.ownerId !== before?.ownerId) {
    await notifyCrm({ userIds: [d.ownerId], actorId: user.id, subject: "คุณได้รับมอบหมายดีล", body: d.title, type: "crm_deal", payload: { dealId: id } });
  }
  revalidateCrm(`/crm/deals/${id}`, "/crm/deals", "/crm");
  return { ok: true, id };
}

export async function deleteDeal(id: string) {
  await requireCrm();
  await prisma.deal.delete({ where: { id } });
  revalidateCrm("/crm/deals", "/crm");
  return { ok: true };
}

// ลากการ์ดใน Kanban เปลี่ยนสเตจ → ปรับ probability ตามค่าเริ่มของสเตจ
export async function setDealStage(id: string, stageId: unknown) {
  await requireCrm();
  const sid = z.string().min(1).parse(stageId);
  const prob = await stageProbability(sid);
  await prisma.deal.update({ where: { id }, data: { stageId: sid, probability: prob } });
  revalidateCrm("/crm/deals", "/crm");
  return { ok: true };
}

// ปิดดีล WON/LOST (หรือกลับมา OPEN) → เซ็ต closedAt + probability
export async function setDealOutcome(id: string, outcome: unknown, lostReason?: unknown) {
  const user = await requireCrm();
  const o = z.nativeEnum(DealOutcome).parse(outcome);
  const reason = o === "LOST" ? z.string().trim().refine((s) => LOST_REASON_ORDER.includes(s), "เหตุผลไม่ถูกต้อง").optional().nullable().parse(lostReason) ?? null : null;
  const before = await prisma.deal.findUnique({ where: { id }, select: { ownerId: true, title: true } });
  await prisma.deal.update({
    where: { id },
    data: {
      outcome: o,
      lostReason: reason,
      closedAt: o === "OPEN" ? null : new Date(),
      probability: o === "WON" ? 100 : o === "LOST" ? 0 : undefined,
    },
  });
  if (before) {
    await notifyCrm({ userIds: [before.ownerId], actorId: user.id, subject: "ดีลมีการเปลี่ยนสถานะ", body: `"${before.title}" → ${DEAL_OUTCOME_META[o].label}`, type: "crm_deal", payload: { dealId: id } });
  }
  revalidateCrm(`/crm/deals/${id}`, "/crm/deals", "/crm");
  return { ok: true };
}
