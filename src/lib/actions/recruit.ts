"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { RecruitStatus } from "@prisma/client";
import { SOURCE_ORDER, STATUS_META } from "@/lib/recruit/meta";

// รับสมัครงานเป็นงานฝั่ง HR/ผู้บริหาร — จำกัดให้เฉพาะ CEO/ADMIN เขียนได้
async function requireManager() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (session.user.role !== "CEO" && session.user.role !== "ADMIN") throw new Error("ไม่มีสิทธิ์");
  return session.user;
}

// ผู้เกี่ยวข้องบนการ์ดรับสมัคร (ผู้รับผิดชอบ/ผู้ตรวจ)
type RecruitRoles = { responsibleId: string | null; reviewerId: string | null };
const recruitRoleIds = (r: RecruitRoles): string[] => [r.responsibleId, r.reviewerId].filter((x): x is string => !!x);

// เด้งกระดิ่ง (และหน้าแรก) ให้คนบนการ์ดรับสมัคร — ตัดคนที่กดเอง, no-op ถ้าว่าง
async function notifyRecruit(userIds: string[], actorId: string, subject: string, body: string, recruitId: string) {
  const ids = [...new Set(userIds)].filter((id) => id && id !== actorId);
  if (ids.length === 0) return;
  try {
    await prisma.notification.createMany({
      data: ids.map((userId) => ({
        userId,
        channel: "IN_APP" as const,
        status: "PENDING" as const,
        subject,
        body,
        payload: { type: "recruit_assigned", recruitId },
      })),
    });
  } catch {}
}

// ISO date string ที่ parse ได้จริง (กัน "ขยะ" → Invalid Date → Prisma 500)
const dateStr = z.string().refine((s) => !Number.isNaN(new Date(s).getTime()), "วันที่ไม่ถูกต้อง").optional().nullable();

const recruitSchema = z.object({
  title: z.string().trim().min(1).max(200),
  position: z.string().trim().max(120).optional().nullable(),
  headcount: z.coerce.number().int().min(0).max(9999).optional().nullable(),
  source: z.string().trim().refine((s) => SOURCE_ORDER.includes(s), "ช่องทางไม่ถูกต้อง"),
  status: z.nativeEnum(RecruitStatus),
  startAt: dateStr,
  publishAt: dateStr,
  closeAt: dateStr,
  link: z.string().trim().max(2000).optional().nullable(),
  jd: z.string().trim().max(20000).optional().nullable(),
  note: z.string().trim().max(20000).optional().nullable(),
  responsibleId: z.string().optional().nullable(),
  reviewerId: z.string().optional().nullable(),
});

function toData(d: z.infer<typeof recruitSchema>) {
  return {
    title: d.title,
    position: d.position || null,
    headcount: d.headcount ?? null,
    source: d.source,
    status: d.status,
    startAt: d.startAt ? new Date(d.startAt) : null,
    publishAt: d.publishAt ? new Date(d.publishAt) : null,
    closeAt: d.closeAt ? new Date(d.closeAt) : null,
    link: d.link || null,
    jd: d.jd || null,
    note: d.note || null,
    responsibleId: d.responsibleId || null,
    reviewerId: d.reviewerId || null,
  };
}

export async function createRecruit(input: unknown) {
  const user = await requireManager();
  const d = recruitSchema.parse(input);
  const item = await prisma.recruitPost.create({ data: { ...toData(d), createdById: user.id } });
  await notifyRecruit(recruitRoleIds({ responsibleId: d.responsibleId ?? null, reviewerId: d.reviewerId ?? null }), user.id, "คุณถูกมอบหมายงานรับสมัคร", d.title, item.id);
  revalidatePath("/recruit");
  return { ok: true, id: item.id };
}

export async function updateRecruit(id: string, input: unknown) {
  const user = await requireManager();
  const d = recruitSchema.parse(input);
  const before = await prisma.recruitPost.findUnique({ where: { id }, select: { status: true, title: true, responsibleId: true, reviewerId: true } });
  await prisma.recruitPost.update({ where: { id }, data: toData(d) });
  if (before) {
    const had = new Set(recruitRoleIds(before));
    const now = recruitRoleIds({ responsibleId: d.responsibleId ?? null, reviewerId: d.reviewerId ?? null });
    await notifyRecruit(now.filter((x) => !had.has(x)), user.id, "คุณถูกมอบหมายงานรับสมัคร", d.title, id);
    if (d.status !== before.status) {
      await notifyRecruit(now.filter((x) => had.has(x)), user.id, "ประกาศรับสมัครมีการเคลื่อนไหว", `ย้ายไป "${STATUS_META[d.status].label}": ${d.title}`, id);
    }
  }
  revalidatePath("/recruit");
  return { ok: true, id };
}

// แก้ทีละ field จากหน้า detail (inline edit) — whitelist + validate ต่อ field
const INLINE_FIELD = z.enum(["title", "position", "headcount", "source", "status", "startAt", "publishAt", "closeAt", "link", "jd", "note", "responsibleId", "reviewerId"]);
const RECRUIT_ROLE_FIELDS = new Set(["responsibleId", "reviewerId"]);

export async function updateRecruitField(id: string, field: unknown, value: unknown) {
  const user = await requireManager();
  const f = INLINE_FIELD.parse(field);
  const data: Record<string, unknown> = {};
  if (f === "status") data.status = z.nativeEnum(RecruitStatus).parse(value);
  else if (f === "source") data.source = z.string().trim().refine((s) => SOURCE_ORDER.includes(s), "ช่องทางไม่ถูกต้อง").parse(value);
  else if (f === "title") data.title = z.string().trim().min(1).max(200).parse(value);
  else if (f === "headcount") data.headcount = value == null || value === "" ? null : z.coerce.number().int().min(0).max(9999).parse(value);
  else if (f === "startAt" || f === "publishAt" || f === "closeAt") data[f] = value ? new Date(z.string().refine((s) => !Number.isNaN(new Date(s).getTime()), "วันที่ไม่ถูกต้อง").parse(value)) : null;
  else if (RECRUIT_ROLE_FIELDS.has(f)) data[f] = value ? z.string().parse(value) : null;
  else data[f] = value ? z.string().max(20000).parse(value) : null; // position / link / jd / note

  const notifyField = f === "status" || RECRUIT_ROLE_FIELDS.has(f);
  const before = notifyField
    ? await prisma.recruitPost.findUnique({ where: { id }, select: { status: true, title: true, responsibleId: true, reviewerId: true } })
    : null;

  await prisma.recruitPost.update({ where: { id }, data });

  if (before) {
    if (RECRUIT_ROLE_FIELDS.has(f) && typeof value === "string" && value) {
      if (!recruitRoleIds(before).includes(value)) {
        await notifyRecruit([value], user.id, "คุณถูกมอบหมายงานรับสมัคร", before.title, id);
      }
    } else if (f === "status") {
      const next = z.nativeEnum(RecruitStatus).parse(value);
      if (next !== before.status) {
        await notifyRecruit(recruitRoleIds(before), user.id, "ประกาศรับสมัครมีการเคลื่อนไหว", `ย้ายไป "${STATUS_META[next].label}": ${before.title}`, id);
      }
    }
  }

  revalidatePath(`/recruit/${id}`);
  revalidatePath("/recruit");
  return { ok: true };
}

export async function deleteRecruitAttachment(attId: string) {
  await requireManager();
  const att = await prisma.recruitAttachment.delete({ where: { id: attId }, select: { recruitId: true } });
  revalidatePath(`/recruit/${att.recruitId}`);
  return { ok: true };
}

export async function deleteRecruit(id: string) {
  await requireManager();
  await prisma.recruitPost.delete({ where: { id } });
  revalidatePath("/recruit");
  return { ok: true };
}

// เปลี่ยนสถานะอย่างเดียว (ใช้ตอนลากการ์ดใน Kanban) → การ์ดเคลื่อนไหว เด้งผู้เกี่ยวข้อง
export async function setRecruitStatus(id: string, status: unknown) {
  const user = await requireManager();
  const s = z.nativeEnum(RecruitStatus).parse(status);
  const before = await prisma.recruitPost.findUnique({ where: { id }, select: { status: true, title: true, responsibleId: true, reviewerId: true } });
  await prisma.recruitPost.update({ where: { id }, data: { status: s } });
  if (before && before.status !== s) {
    await notifyRecruit(recruitRoleIds(before), user.id, "ประกาศรับสมัครมีการเคลื่อนไหว", `ย้ายไป "${STATUS_META[s].label}": ${before.title}`, id);
  }
  revalidatePath("/recruit");
  return { ok: true };
}
