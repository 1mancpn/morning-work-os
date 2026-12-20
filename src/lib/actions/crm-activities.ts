"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ACTIVITY_ORDER, activityLabel } from "@/lib/crm/crm-meta";
import { requireCrm, notifyCrm, revalidateCrm, dateStr, toDate } from "@/lib/actions/crm-shared";

const activitySchema = z.object({
  type: z.string().trim().refine((s) => ACTIVITY_ORDER.includes(s), "ประเภทไม่ถูกต้อง"),
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().max(20000).optional().nullable(),
  dueAt: dateStr,
  customerId: z.string().optional().nullable(),
  contactId: z.string().optional().nullable(),
  dealId: z.string().optional().nullable(),
  assigneeId: z.string().optional().nullable(),
});

function toData(d: z.infer<typeof activitySchema>) {
  return {
    type: d.type,
    subject: d.subject,
    body: d.body || null,
    dueAt: toDate(d.dueAt),
    customerId: d.customerId || null,
    contactId: d.contactId || null,
    dealId: d.dealId || null,
    assigneeId: d.assigneeId || null,
  };
}

function revalidateLinks(d: { customerId?: string | null; dealId?: string | null }) {
  revalidateCrm("/crm/activities", "/crm");
  if (d.customerId) revalidateCrm(`/crm/customers/${d.customerId}`);
  if (d.dealId) revalidateCrm(`/crm/deals/${d.dealId}`);
}

export async function createActivity(input: unknown) {
  const user = await requireCrm();
  const d = activitySchema.parse(input);
  const item = await prisma.crmActivity.create({ data: { ...toData(d), createdById: user.id } });
  await notifyCrm({ userIds: [d.assigneeId], actorId: user.id, subject: `มีกิจกรรม CRM (${activityLabel(d.type)})`, body: d.subject, type: "crm_activity", payload: { activityId: item.id, dealId: d.dealId, customerId: d.customerId } });
  revalidateLinks(d);
  return { ok: true, id: item.id };
}

export async function updateActivity(id: string, input: unknown) {
  const user = await requireCrm();
  const d = activitySchema.parse(input);
  const before = await prisma.crmActivity.findUnique({ where: { id }, select: { assigneeId: true } });
  await prisma.crmActivity.update({ where: { id }, data: toData(d) });
  if (d.assigneeId && d.assigneeId !== before?.assigneeId) {
    await notifyCrm({ userIds: [d.assigneeId], actorId: user.id, subject: `มีกิจกรรม CRM (${activityLabel(d.type)})`, body: d.subject, type: "crm_activity", payload: { activityId: id, dealId: d.dealId, customerId: d.customerId } });
  }
  revalidateLinks(d);
  return { ok: true, id };
}

export async function toggleActivityDone(id: string, done: unknown) {
  await requireCrm();
  const v = z.coerce.boolean().parse(done);
  const item = await prisma.crmActivity.update({
    where: { id },
    data: { done: v, doneAt: v ? new Date() : null },
    select: { customerId: true, dealId: true },
  });
  revalidateLinks(item);
  return { ok: true };
}

export async function deleteActivity(id: string) {
  await requireCrm();
  const item = await prisma.crmActivity.delete({ where: { id }, select: { customerId: true, dealId: true } });
  revalidateLinks(item);
  return { ok: true };
}
