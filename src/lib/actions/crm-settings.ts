"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { SupportPriority } from "@prisma/client";
import { requireCrm, revalidateCrm } from "@/lib/actions/crm-shared";

// ---- Pipeline stages ----
const stageSchema = z.object({
  label: z.string().trim().min(1).max(60),
  color: z.string().trim().max(20).optional(),
  probability: z.coerce.number().int().min(0).max(100).optional(),
});

// คีย์เสถียรจาก label (ไม่ชนของเดิม)
function slugify(label: string) {
  const base = label.toLowerCase().replace(/[^a-z0-9ก-๙]+/gi, "-").replace(/^-+|-+$/g, "") || "stage";
  return `${base}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function createStage(input: unknown) {
  await requireCrm();
  const d = stageSchema.parse(input);
  const last = await prisma.pipelineStage.findFirst({ orderBy: { order: "desc" }, select: { order: true } });
  await prisma.pipelineStage.create({
    data: { key: slugify(d.label), label: d.label, color: d.color || "zinc", probability: d.probability ?? 0, order: (last?.order ?? -1) + 1 },
  });
  revalidateCrm("/crm/settings", "/crm/deals");
  return { ok: true };
}

export async function updateStage(id: string, input: unknown) {
  await requireCrm();
  const d = stageSchema.parse(input);
  await prisma.pipelineStage.update({ where: { id }, data: { label: d.label, color: d.color || undefined, probability: d.probability ?? undefined } });
  revalidateCrm("/crm/settings", "/crm/deals");
  return { ok: true };
}

// ลบสเตจ — ถ้ามีดีลอยู่ ทำเป็นซ่อน (isActive=false) เพื่อกันดีลกำพร้า
export async function deleteStage(id: string) {
  await requireCrm();
  const count = await prisma.deal.count({ where: { stageId: id } });
  if (count > 0) {
    await prisma.pipelineStage.update({ where: { id }, data: { isActive: false } });
  } else {
    await prisma.pipelineStage.delete({ where: { id } });
  }
  revalidateCrm("/crm/settings", "/crm/deals");
  return { ok: true, hidden: count > 0 };
}

export async function reorderStages(ids: unknown) {
  await requireCrm();
  const list = z.array(z.string()).parse(ids);
  await prisma.$transaction(list.map((id, i) => prisma.pipelineStage.update({ where: { id }, data: { order: i } })));
  revalidateCrm("/crm/settings", "/crm/deals");
  return { ok: true };
}

// ---- SLA policy ----
const slaSchema = z.object({
  priority: z.nativeEnum(SupportPriority),
  name: z.string().trim().min(1).max(60),
  firstResponseMin: z.coerce.number().int().min(1).max(100000),
  resolutionMin: z.coerce.number().int().min(1).max(1000000),
  isActive: z.coerce.boolean().optional(),
});

export async function upsertSlaPolicy(input: unknown) {
  await requireCrm();
  const d = slaSchema.parse(input);
  await prisma.slaPolicy.upsert({
    where: { priority: d.priority },
    create: { priority: d.priority, name: d.name, firstResponseMin: d.firstResponseMin, resolutionMin: d.resolutionMin, isActive: d.isActive ?? true },
    update: { name: d.name, firstResponseMin: d.firstResponseMin, resolutionMin: d.resolutionMin, isActive: d.isActive ?? true },
  });
  revalidateCrm("/crm/settings", "/crm/support");
  return { ok: true };
}
