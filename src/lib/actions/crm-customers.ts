"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { SOURCE_ORDER } from "@/lib/crm/crm-meta";
import { requireCrm, notifyCrm, revalidateCrm } from "@/lib/actions/crm-shared";

const customerSchema = z.object({
  name: z.string().trim().min(1).max(200),
  legalName: z.string().trim().max(300).optional().nullable(),
  taxId: z.string().trim().max(20).optional().nullable(),
  branch: z.string().trim().max(120).optional().nullable(),
  address: z.string().trim().max(2000).optional().nullable(),
  phone: z.string().trim().max(60).optional().nullable(),
  email: z.string().trim().max(200).optional().nullable(),
  website: z.string().trim().max(300).optional().nullable(),
  source: z.string().trim().refine((s) => SOURCE_ORDER.includes(s), "ช่องทางไม่ถูกต้อง"),
  note: z.string().trim().max(20000).optional().nullable(),
  ownerId: z.string().optional().nullable(),
});

function toData(d: z.infer<typeof customerSchema>) {
  return {
    name: d.name,
    legalName: d.legalName || null,
    taxId: d.taxId || null,
    branch: d.branch || null,
    address: d.address || null,
    phone: d.phone || null,
    email: d.email || null,
    website: d.website || null,
    source: d.source,
    note: d.note || null,
    ownerId: d.ownerId || null,
  };
}

export async function createCustomer(input: unknown) {
  const user = await requireCrm();
  const d = customerSchema.parse(input);
  const item = await prisma.customer.create({ data: { ...toData(d), createdById: user.id } });
  await notifyCrm({ userIds: [d.ownerId], actorId: user.id, subject: "คุณได้รับมอบหมายดูแลลูกค้า", body: d.name, type: "crm_customer", payload: { customerId: item.id } });
  revalidateCrm("/crm/customers", "/crm");
  return { ok: true, id: item.id };
}

export async function updateCustomer(id: string, input: unknown) {
  const user = await requireCrm();
  const d = customerSchema.parse(input);
  const before = await prisma.customer.findUnique({ where: { id }, select: { ownerId: true } });
  await prisma.customer.update({ where: { id }, data: toData(d) });
  if (d.ownerId && d.ownerId !== before?.ownerId) {
    await notifyCrm({ userIds: [d.ownerId], actorId: user.id, subject: "คุณได้รับมอบหมายดูแลลูกค้า", body: d.name, type: "crm_customer", payload: { customerId: id } });
  }
  revalidateCrm(`/crm/customers/${id}`, "/crm/customers", "/crm");
  return { ok: true, id };
}

export async function deleteCustomer(id: string) {
  await requireCrm();
  await prisma.customer.delete({ where: { id } });
  revalidateCrm("/crm/customers", "/crm");
  return { ok: true };
}

// ---- ผู้ติดต่อ (ContactPerson) ----
const contactSchema = z.object({
  customerId: z.string().min(1),
  name: z.string().trim().min(1).max(200),
  title: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(60).optional().nullable(),
  email: z.string().trim().max(200).optional().nullable(),
  lineId: z.string().trim().max(120).optional().nullable(),
  isPrimary: z.coerce.boolean().optional(),
  note: z.string().trim().max(5000).optional().nullable(),
});

function contactData(d: z.infer<typeof contactSchema>) {
  return {
    name: d.name,
    title: d.title || null,
    phone: d.phone || null,
    email: d.email || null,
    lineId: d.lineId || null,
    isPrimary: !!d.isPrimary,
    note: d.note || null,
  };
}

export async function createContact(input: unknown) {
  await requireCrm();
  const d = contactSchema.parse(input);
  // ผู้ติดต่อหลักได้คนเดียว: ถ้าตั้งใหม่เป็นหลัก ปลดคนอื่นก่อน
  if (d.isPrimary) await prisma.contactPerson.updateMany({ where: { customerId: d.customerId }, data: { isPrimary: false } });
  const item = await prisma.contactPerson.create({ data: { ...contactData(d), customerId: d.customerId } });
  revalidateCrm(`/crm/customers/${d.customerId}`);
  return { ok: true, id: item.id };
}

export async function updateContact(id: string, input: unknown) {
  await requireCrm();
  const d = contactSchema.parse(input);
  if (d.isPrimary) await prisma.contactPerson.updateMany({ where: { customerId: d.customerId, NOT: { id } }, data: { isPrimary: false } });
  await prisma.contactPerson.update({ where: { id }, data: contactData(d) });
  revalidateCrm(`/crm/customers/${d.customerId}`);
  return { ok: true, id };
}

export async function deleteContact(id: string) {
  await requireCrm();
  const c = await prisma.contactPerson.delete({ where: { id }, select: { customerId: true } });
  revalidateCrm(`/crm/customers/${c.customerId}`);
  return { ok: true };
}
