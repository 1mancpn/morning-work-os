"use server";

// action สาธารณะ (ไม่ต้องล็อกอิน) — เรียกจากหน้า /crm/doc/[token] ตรวจสิทธิ์ด้วย shareToken เท่านั้น
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export async function acceptQuotationByToken(token: unknown) {
  const t = z.string().min(1).parse(token);
  const doc = await prisma.salesDocument.findFirst({
    where: { shareToken: t },
    select: { id: true, docType: true, status: true, number: true, custName: true, ownerId: true },
  });
  if (!doc) throw new Error("ไม่พบเอกสาร");
  if (doc.docType !== "QUOTATION") throw new Error("เอกสารนี้ยอมรับไม่ได้");
  if (doc.status === "ACCEPTED") return { ok: true, already: true };
  if (doc.status !== "SENT" && doc.status !== "DRAFT") throw new Error("สถานะเอกสารไม่สามารถยอมรับได้");

  await prisma.salesDocument.update({ where: { id: doc.id }, data: { status: "ACCEPTED", acceptedAt: new Date() } });

  // แจ้งเตือนเจ้าของเอกสาร + CEO ทุกคน
  try {
    const ceos = await prisma.user.findMany({ where: { role: "CEO" }, select: { id: true } });
    const ids = [...new Set([doc.ownerId, ...ceos.map((c) => c.id)].filter((x): x is string => !!x))];
    if (ids.length) {
      await prisma.notification.createMany({
        data: ids.map((userId) => ({
          userId,
          channel: "IN_APP" as const,
          status: "PENDING" as const,
          subject: "ลูกค้ายอมรับใบเสนอราคา",
          body: `${doc.number ?? "ใบเสนอราคา"} — ${doc.custName}`,
          payload: { type: "crm_doc", documentId: doc.id },
        })),
      });
    }
  } catch {}

  revalidatePath(`/crm/documents/${doc.id}`);
  revalidatePath("/crm/documents");
  revalidatePath(`/crm/doc/${t}`);
  return { ok: true };
}
