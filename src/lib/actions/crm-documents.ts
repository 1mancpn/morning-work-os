"use server";

import { z } from "zod";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { DocType, DocStatus, type Prisma } from "@prisma/client";
import { DOC_TYPE_META } from "@/lib/crm/crm-meta";
import { computeDocTotals, formatAmount } from "@/lib/crm/money";
import { SELLER } from "@/lib/crm/company";
import { sendMail } from "@/lib/integrations/mail";
import { requireCrm, revalidateCrm, dateStr, toDate } from "@/lib/actions/crm-shared";
import { APP_URL } from "@/lib/site-config";

const itemSchema = z.object({
  description: z.string().trim().min(1).max(500),
  qty: z.coerce.number().min(0).max(999999),
  unitPrice: z.coerce.number().min(0).max(9_999_999_999),
  discount: z.coerce.number().min(0).max(9_999_999_999).optional(),
});

const docSchema = z.object({
  docType: z.nativeEnum(DocType),
  customerId: z.string().optional().nullable(),
  custName: z.string().trim().min(1).max(300),
  custTaxId: z.string().trim().max(20).optional().nullable(),
  custBranch: z.string().trim().max(120).optional().nullable(),
  custAddress: z.string().trim().max(2000).optional().nullable(),
  custPhone: z.string().trim().max(60).optional().nullable(),
  vatMode: z.enum(["EXCLUSIVE", "INCLUSIVE"]),
  vatRate: z.coerce.number().min(0).max(100).optional(),
  whtRate: z.coerce.number().min(0).max(100).optional(),
  docDiscount: z.coerce.number().min(0).max(9_999_999_999).optional(),
  validUntil: dateStr,
  dueDate: dateStr,
  notes: z.string().trim().max(5000).optional().nullable(),
  terms: z.string().trim().max(5000).optional().nullable(),
  dealId: z.string().optional().nullable(),
  ownerId: z.string().optional().nullable(),
  items: z.array(itemSchema).min(1, "ต้องมีอย่างน้อย 1 รายการ"),
});

type DocInput = z.infer<typeof docSchema>;

function totalsOf(d: DocInput) {
  return computeDocTotals(d.items, { vatMode: d.vatMode, vatRate: d.vatRate ?? 7, docDiscount: d.docDiscount ?? 0, whtRate: d.whtRate ?? 0 });
}

function headerData(d: DocInput) {
  const t = totalsOf(d);
  return {
    customerId: d.customerId || null,
    custName: d.custName,
    custTaxId: d.custTaxId || null,
    custBranch: d.custBranch || null,
    custAddress: d.custAddress || null,
    custPhone: d.custPhone || null,
    vatMode: d.vatMode,
    vatRate: d.vatRate ?? 7,
    subtotal: t.subtotal,
    discount: t.discount,
    vatAmount: t.vatAmount,
    grandTotal: t.grandTotal,
    whtRate: d.whtRate ?? 0,
    whtAmount: t.whtAmount,
    validUntil: toDate(d.validUntil),
    dueDate: toDate(d.dueDate),
    notes: d.notes || null,
    terms: d.terms || null,
    dealId: d.dealId || null,
    ownerId: d.ownerId || null,
  };
}

function itemRows(d: DocInput) {
  const t = totalsOf(d);
  return d.items.map((it, i) => ({
    order: i,
    description: it.description,
    qty: it.qty,
    unitPrice: it.unitPrice,
    discount: it.discount ?? 0,
    amount: t.lineAmounts[i],
  }));
}

export async function createDocument(input: unknown) {
  const user = await requireCrm();
  const d = docSchema.parse(input);
  const doc = await prisma.salesDocument.create({
    data: {
      docType: d.docType,
      status: "DRAFT",
      ...headerData(d),
      createdById: user.id,
      ownerId: d.ownerId || user.id,
      items: { create: itemRows(d) },
    },
  });
  revalidateCrm("/crm/documents", "/crm");
  return { ok: true, id: doc.id };
}

// แก้ได้เฉพาะตอน DRAFT (หลัง issue ห้ามแก้ — กฎหมาย) → แทนรายการทั้งชุด
export async function updateDocument(id: string, input: unknown) {
  await requireCrm();
  const d = docSchema.parse(input);
  const cur = await prisma.salesDocument.findUnique({ where: { id }, select: { status: true } });
  if (!cur) throw new Error("ไม่พบเอกสาร");
  if (cur.status !== "DRAFT") throw new Error("เอกสารที่ออกเลขแล้วแก้ไขไม่ได้");
  await prisma.$transaction([
    prisma.salesDocumentItem.deleteMany({ where: { documentId: id } }),
    prisma.salesDocument.update({ where: { id }, data: { ...headerData(d), items: { create: itemRows(d) } } }),
  ]);
  revalidateCrm(`/crm/documents/${id}`, "/crm/documents", "/crm");
  return { ok: true, id };
}

// แปลงเรคคอร์ดปัจจุบัน (Decimal/Date) → snapshot JSON รูปแบบ PrintDoc สำหรับเก็บประวัติเวอร์ชัน
function snapshotOf(doc: {
  id: string; docType: DocType; number: string | null; status: DocStatus; version: number;
  issueDate: Date | null; validUntil: Date | null; dueDate: Date | null;
  custName: string; custTaxId: string | null; custBranch: string | null; custAddress: string | null; custPhone: string | null;
  vatMode: string; vatRate: Prisma.Decimal; subtotal: Prisma.Decimal; discount: Prisma.Decimal; vatAmount: Prisma.Decimal; grandTotal: Prisma.Decimal; whtRate: Prisma.Decimal; whtAmount: Prisma.Decimal;
  notes: string | null; terms: string | null;
  items: { id: string; order: number; description: string; qty: Prisma.Decimal; unitPrice: Prisma.Decimal; discount: Prisma.Decimal; amount: Prisma.Decimal }[];
}) {
  const n = (v: Prisma.Decimal) => Number(v);
  return {
    id: doc.id, docType: doc.docType, number: doc.number, status: doc.status, version: doc.version,
    issueDate: doc.issueDate ? doc.issueDate.toISOString() : null,
    validUntil: doc.validUntil ? doc.validUntil.toISOString() : null,
    dueDate: doc.dueDate ? doc.dueDate.toISOString() : null,
    custName: doc.custName, custTaxId: doc.custTaxId, custBranch: doc.custBranch, custAddress: doc.custAddress, custPhone: doc.custPhone,
    vatMode: doc.vatMode, vatRate: n(doc.vatRate), subtotal: n(doc.subtotal), discount: n(doc.discount), vatAmount: n(doc.vatAmount), grandTotal: n(doc.grandTotal), whtRate: n(doc.whtRate), whtAmount: n(doc.whtAmount),
    notes: doc.notes, terms: doc.terms,
    items: doc.items.map((it) => ({ id: it.id, order: it.order, description: it.description, qty: n(it.qty), unitPrice: n(it.unitPrice), discount: n(it.discount), amount: n(it.amount) })),
  };
}

// แก้เอกสารที่ออกเลขแล้ว = บันทึกเป็น "เวอร์ชันใหม่" (เลขเดิม) + เก็บ snapshot เวอร์ชันเก่าไว้ดูย้อนหลัง
// เลขเอกสาร / shareToken / issueDate / status คงเดิม ลิงก์ลูกค้าจะเห็นเวอร์ชันล่าสุดเสมอ
export async function reviseDocument(id: string, input: unknown, note?: unknown) {
  const user = await requireCrm();
  const d = docSchema.parse(input);
  const reason = typeof note === "string" ? note.trim().slice(0, 1000) : "";
  const cur = await prisma.salesDocument.findUnique({ where: { id }, include: { items: { orderBy: { order: "asc" } } } });
  if (!cur) throw new Error("ไม่พบเอกสาร");
  if (!cur.number) throw new Error("เอกสารร่างยังไม่ได้ออกเลข ใช้การบันทึกปกติ");
  if (cur.status === "VOID") throw new Error("เอกสารที่ยกเลิกแล้วแก้ไขไม่ได้");
  await prisma.$transaction([
    prisma.salesDocumentVersion.create({
      data: {
        documentId: id,
        version: cur.version,
        snapshot: snapshotOf(cur),
        note: reason || null,
        createdById: user.id,
        createdByName: user.name ?? null,
      },
    }),
    prisma.salesDocumentItem.deleteMany({ where: { documentId: id } }),
    prisma.salesDocument.update({ where: { id }, data: { ...headerData(d), version: cur.version + 1, items: { create: itemRows(d) } } }),
  ]);
  revalidateCrm(`/crm/documents/${id}`, "/crm/documents", "/crm");
  return { ok: true, id };
}

// ออกเลขเอกสาร (atomic ผ่าน DocCounter) — assign เฉพาะใน $transaction กันเลขซ้ำ
export async function issueDocument(id: string) {
  await requireCrm();
  const number = await prisma.$transaction(async (tx) => {
    const doc = await tx.salesDocument.findUnique({ where: { id }, select: { status: true, docType: true, number: true } });
    if (!doc) throw new Error("ไม่พบเอกสาร");
    if (doc.number) return doc.number; // ออกเลขแล้ว — idempotent
    const now = new Date();
    // ฟอร์แมตเลขรัน = PREFIX-YYYYMM#### (ลำดับรีเซ็ตรายเดือน ตรงกับที่บริษัทใช้จริง เช่น QT-2026060001)
    // เก็บ YYYYMM ลงคอลัมน์ DocCounter.year เพื่อให้ตัวนับ atomic เป็นรายเดือนโดยไม่ต้อง migration
    const ym = now.getFullYear() * 100 + (now.getMonth() + 1);
    const ctr = await tx.docCounter.upsert({
      where: { docType_year: { docType: doc.docType, year: ym } },
      create: { docType: doc.docType, year: ym, seq: 1 },
      update: { seq: { increment: 1 } },
      select: { seq: true },
    });
    const num = `${DOC_TYPE_META[doc.docType].prefix}-${ym}${String(ctr.seq).padStart(4, "0")}`;
    await tx.salesDocument.update({ where: { id }, data: { number: num, issueDate: now, status: doc.status === "DRAFT" ? "SENT" : doc.status } });
    return num;
  });
  revalidateCrm(`/crm/documents/${id}`, "/crm/documents", "/crm");
  return { ok: true, number };
}

const CONVERT: Record<string, { to: DocType; allow: DocStatus[] }> = {
  QUOTATION: { to: "INVOICE", allow: ["SENT", "ACCEPTED"] },
  INVOICE: { to: "RECEIPT", allow: ["SENT", "PAID"] },
};

// แปลงเอกสารต่อเนื่อง: ใบเสนอราคา→ใบกำกับภาษี→ใบเสร็จ (copy snapshot+รายการ เป็น DRAFT ใหม่)
export async function convertDocument(id: string) {
  const user = await requireCrm();
  const src = await prisma.salesDocument.findUnique({ where: { id }, include: { items: { orderBy: { order: "asc" } } } });
  if (!src) throw new Error("ไม่พบเอกสาร");
  const rule = CONVERT[src.docType];
  if (!rule) throw new Error("เอกสารนี้แปลงต่อไม่ได้");
  if (!rule.allow.includes(src.status)) throw new Error("สถานะเอกสารยังแปลงต่อไม่ได้");
  const dec = (v: Prisma.Decimal) => Number(v);
  const doc = await prisma.salesDocument.create({
    data: {
      docType: rule.to,
      status: "DRAFT",
      customerId: src.customerId,
      custName: src.custName,
      custTaxId: src.custTaxId,
      custBranch: src.custBranch,
      custAddress: src.custAddress,
      custPhone: src.custPhone,
      vatMode: src.vatMode,
      vatRate: src.vatRate,
      subtotal: src.subtotal,
      discount: src.discount,
      vatAmount: src.vatAmount,
      grandTotal: src.grandTotal,
      whtRate: src.whtRate,
      whtAmount: src.whtAmount,
      notes: src.notes,
      terms: src.terms,
      dealId: src.dealId,
      sourceDocId: src.id,
      ownerId: src.ownerId || user.id,
      createdById: user.id,
      items: {
        create: src.items.map((it) => ({
          order: it.order,
          description: it.description,
          qty: dec(it.qty),
          unitPrice: dec(it.unitPrice),
          discount: dec(it.discount),
          amount: dec(it.amount),
        })),
      },
    },
  });
  revalidateCrm("/crm/documents", "/crm");
  return { ok: true, id: doc.id, docType: rule.to };
}

export async function setDocStatus(id: string, status: unknown) {
  await requireCrm();
  const s = z.nativeEnum(DocStatus).parse(status);
  await prisma.salesDocument.update({ where: { id }, data: { status: s } });
  revalidateCrm(`/crm/documents/${id}`, "/crm/documents", "/crm");
  return { ok: true };
}

export async function voidDocument(id: string) {
  await requireCrm();
  await prisma.salesDocument.update({ where: { id }, data: { status: "VOID" } });
  revalidateCrm(`/crm/documents/${id}`, "/crm/documents", "/crm");
  return { ok: true };
}

export async function deleteDocument(id: string) {
  await requireCrm();
  const doc = await prisma.salesDocument.findUnique({ where: { id }, select: { status: true, number: true } });
  if (doc?.number) throw new Error("เอกสารที่ออกเลขแล้วลบไม่ได้ ใช้ยกเลิก (VOID) แทน");
  await prisma.salesDocument.delete({ where: { id } });
  revalidateCrm("/crm/documents", "/crm");
  return { ok: true };
}

// สร้าง/เพิกถอน token สำหรับลิงก์สาธารณะส่งลูกค้า
export async function regenerateShareToken(id: string) {
  await requireCrm();
  const token = randomUUID();
  await prisma.salesDocument.update({ where: { id }, data: { shareToken: token } });
  revalidateCrm(`/crm/documents/${id}`);
  return { ok: true, token };
}

export async function revokeShareToken(id: string) {
  await requireCrm();
  await prisma.salesDocument.update({ where: { id }, data: { shareToken: null } });
  revalidateCrm(`/crm/documents/${id}`);
  return { ok: true };
}

// ส่งเอกสารให้ลูกค้าทางอีเมล (ลิงก์สาธารณะ) — ต้องมีอีเมลลูกค้า + shareToken
export async function sendDocumentEmail(id: string) {
  await requireCrm();
  const doc = await prisma.salesDocument.findUnique({
    where: { id },
    include: { customer: { select: { email: true } } },
  });
  if (!doc) throw new Error("ไม่พบเอกสาร");
  const to = doc.customer?.email;
  if (!to) throw new Error("ลูกค้ายังไม่มีอีเมล — เพิ่มอีเมลลูกค้าก่อน");
  if (!doc.shareToken) throw new Error("เอกสารนี้ปิดลิงก์สาธารณะอยู่ เปิดลิงก์ก่อนส่ง");
  const url = `${APP_URL}/crm/doc/${doc.shareToken}`;
  const label = DOC_TYPE_META[doc.docType].label;
  await sendMail({
    to,
    subject: `${label} ${doc.number ?? ""} — ${SELLER.name}`,
    html: `<p>เรียน ${doc.custName}</p>
<p>${SELLER.name} ขอนำส่ง<b>${label} ${doc.number ?? ""}</b> ยอดรวม ${formatAmount(doc.grandTotal)} บาท</p>
<p><a href="${url}">▶ เปิดดู / พิมพ์เอกสาร</a></p>
<p>ขอบคุณครับ<br/>${SELLER.name} · ${SELLER.phone}</p>`,
    text: `${label} ${doc.number ?? ""} — ${url}`,
  });
  revalidateCrm(`/crm/documents/${id}`);
  return { ok: true, to };
}
