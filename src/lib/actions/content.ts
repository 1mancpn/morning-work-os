"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { ChannelPlatform, ContentStatus } from "@prisma/client";
import { STATUS_META } from "@/lib/content/meta";
import { requireContentManager, requireContentOwner } from "@/lib/content/access";

async function requireUser() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  return session.user;
}

// ผู้เกี่ยวข้องบนการ์ดคอนเทนต์ (ผู้รับผิดชอบ/ผู้ทำ/ผู้ตรวจ/ผู้โพสต์)
type ContentRoles = { responsibleId: string | null; doerId: string | null; reviewerId: string | null; posterId: string | null };
const contentRoleIds = (c: ContentRoles): string[] =>
  [c.responsibleId, c.doerId, c.reviewerId, c.posterId].filter((x): x is string => !!x);

// เด้งกระดิ่ง (และหน้าแรก) ให้คนบนการ์ดคอนเทนต์ — ตัดคนที่กดเอง, no-op ถ้าว่าง
async function notifyContent(userIds: string[], actorId: string, subject: string, body: string, contentId: string) {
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
        payload: { type: "content_assigned", contentId },
      })),
    });
  } catch {}
}

// แปลง @ชื่อ / @อีเมล ในคอมเมนต์ → user ids (จับแบบเดียวกับฝั่ง task)
async function resolveContentMentions(body: string): Promise<string[]> {
  const matches = Array.from(body.matchAll(/@([^\s@,;.!?]{2,40})/g)).map((m) => m[1]);
  if (matches.length === 0) return [];
  const unique = Array.from(new Set(matches.map((s) => s.toLowerCase())));
  const users = await prisma.user.findMany({
    where: {
      active: true,
      OR: unique.flatMap((m) => [
        { name: { equals: m, mode: "insensitive" as const } },
        { name: { startsWith: m, mode: "insensitive" as const } },
        { email: { startsWith: m, mode: "insensitive" as const } },
      ]),
    },
    select: { id: true },
    take: 20,
  });
  return users.map((u) => u.id);
}

// ── Pages (เพจ) ──────────────────────────────────────────────────────────
const pageSchema = z.object({
  name: z.string().trim().min(1).max(120),
  note: z.string().trim().max(2000).optional().nullable(),
});

export async function createPage(input: unknown) {
  await requireUser();
  const d = pageSchema.parse(input);
  const page = await prisma.contentPage.create({ data: { name: d.name, note: d.note || null } });
  revalidatePath("/content/channels");
  return { ok: true, id: page.id };
}

export async function updatePage(id: string, input: unknown) {
  await requireUser();
  const d = pageSchema.parse(input);
  await prisma.contentPage.update({ where: { id }, data: { name: d.name, note: d.note || null } });
  revalidatePath("/content/channels");
  return { ok: true };
}

export async function deletePage(id: string) {
  requireContentManager(await requireUser());
  await prisma.contentPage.delete({ where: { id } });
  revalidatePath("/content/channels");
  return { ok: true };
}

const channelSchema = z.object({
  pageId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  platform: z.nativeEnum(ChannelPlatform),
  handle: z.string().trim().max(120).optional().nullable(),
  logoUrl: z.string().trim().max(2000).optional().nullable(),
  url: z.string().trim().max(2000).optional().nullable(),
  note: z.string().trim().max(2000).optional().nullable(),
  active: z.boolean().optional(),
});

export async function createChannel(input: unknown) {
  await requireUser();
  const d = channelSchema.parse(input);
  await prisma.channel.create({ data: { pageId: d.pageId, name: d.name, platform: d.platform, handle: d.handle || null, logoUrl: d.logoUrl || null, url: d.url || null, note: d.note || null, active: d.active ?? true } });
  revalidatePath("/content/channels");
  revalidatePath("/content");
  return { ok: true };
}

export async function updateChannel(id: string, input: unknown) {
  await requireUser();
  const d = channelSchema.parse(input);
  await prisma.channel.update({ where: { id }, data: { pageId: d.pageId, name: d.name, platform: d.platform, handle: d.handle || null, logoUrl: d.logoUrl || null, url: d.url || null, note: d.note || null, active: d.active ?? true } });
  revalidatePath("/content/channels");
  revalidatePath("/content");
  return { ok: true };
}

export async function deleteChannel(id: string) {
  requireContentManager(await requireUser());
  await prisma.channel.delete({ where: { id } });
  revalidatePath("/content/channels");
  revalidatePath("/content");
  return { ok: true };
}

// ISO date string ที่ parse ได้จริง (กัน "ขยะ" → Invalid Date → Prisma 500)
const dateStr = z.string().refine((s) => !Number.isNaN(new Date(s).getTime()), "วันที่ไม่ถูกต้อง").optional().nullable();

const contentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  channelId: z.string().optional().nullable(),
  status: z.nativeEnum(ContentStatus),
  startAt: dateStr,
  publishAt: dateStr,
  link: z.string().trim().max(2000).optional().nullable(),
  refs: z.array(z.string().trim().max(2000)).max(20).optional().default([]),
  brief: z.string().trim().max(5000).optional().nullable(),
  note: z.string().trim().max(5000).optional().nullable(),
  responsibleId: z.string().optional().nullable(),
  doerId: z.string().optional().nullable(),
  reviewerId: z.string().optional().nullable(),
  posterId: z.string().optional().nullable(),
});

// Reference links are stored as a JSON array string; empty → null.
function packRefs(refs: string[] | undefined): string | null {
  const clean = (refs ?? []).map((s) => s.trim()).filter(Boolean);
  return clean.length ? JSON.stringify(clean) : null;
}

export async function createContent(input: unknown) {
  const user = await requireUser();
  const d = contentSchema.parse(input);
  const item = await prisma.contentItem.create({
    data: {
      title: d.title,
      channelId: d.channelId || null,
      status: d.status,
      startAt: d.startAt ? new Date(d.startAt) : null,
      publishAt: d.publishAt ? new Date(d.publishAt) : null,
      link: d.link || null,
      refs: packRefs(d.refs),
      brief: d.brief || null,
      note: d.note || null,
      responsibleId: d.responsibleId || null,
      doerId: d.doerId || null,
      reviewerId: d.reviewerId || null,
      posterId: d.posterId || null,
      createdById: user.id,
    },
  });
  // มอบหมาย → เด้งกระดิ่งผู้เกี่ยวข้อง
  await notifyContent(contentRoleIds({ responsibleId: d.responsibleId ?? null, doerId: d.doerId ?? null, reviewerId: d.reviewerId ?? null, posterId: d.posterId ?? null }), user.id, "คุณถูกมอบหมายงานคอนเทนต์", d.title, item.id);
  revalidatePath("/content");
  return { ok: true, id: item.id };
}

export async function updateContent(id: string, input: unknown) {
  const user = await requireUser();
  const d = contentSchema.parse(input);
  const before = await prisma.contentItem.findUnique({
    where: { id },
    select: { status: true, title: true, responsibleId: true, doerId: true, reviewerId: true, posterId: true, channelId: true },
  });
  // Who works on / posts the card and which channel it goes to are owner decisions.
  if (
    before &&
    ((d.responsibleId || null) !== before.responsibleId ||
      (d.doerId || null) !== before.doerId ||
      (d.reviewerId || null) !== before.reviewerId ||
      (d.posterId || null) !== before.posterId ||
      (d.channelId || null) !== before.channelId)
  ) {
    await requireContentOwner(id, user);
  }
  await prisma.contentItem.update({
    where: { id },
    data: {
      title: d.title,
      channelId: d.channelId || null,
      status: d.status,
      startAt: d.startAt ? new Date(d.startAt) : null,
      publishAt: d.publishAt ? new Date(d.publishAt) : null,
      link: d.link || null,
      refs: packRefs(d.refs),
      brief: d.brief || null,
      note: d.note || null,
      responsibleId: d.responsibleId || null,
      doerId: d.doerId || null,
      reviewerId: d.reviewerId || null,
      posterId: d.posterId || null,
    },
  });
  if (before) {
    const had = new Set(contentRoleIds(before));
    const now = contentRoleIds({ responsibleId: d.responsibleId ?? null, doerId: d.doerId ?? null, reviewerId: d.reviewerId ?? null, posterId: d.posterId ?? null });
    // คนที่เพิ่งถูกมอบหมาย
    const added = now.filter((id2) => !had.has(id2));
    await notifyContent(added, user.id, "คุณถูกมอบหมายงานคอนเทนต์", d.title, id);
    // การ์ดเคลื่อนไหว (เปลี่ยนสถานะ) → เด้งผู้เกี่ยวข้องเดิมที่ยังอยู่ (ไม่ซ้ำกับคนที่เพิ่งเพิ่ม)
    if (d.status !== before.status) {
      const stay = now.filter((id2) => had.has(id2));
      await notifyContent(stay, user.id, "คอนเทนต์มีการเคลื่อนไหว", `ย้ายไป "${STATUS_META[d.status].label}": ${d.title}`, id);
    }
  }
  revalidatePath("/content");
  return { ok: true, id };
}

// Inline ref-link editing from the detail page (append / replace the whole list).
export async function setContentRefs(id: string, refs: unknown) {
  await requireUser();
  const arr = z.array(z.string().trim().max(2000)).max(20).parse(refs);
  await prisma.contentItem.update({ where: { id }, data: { refs: packRefs(arr) } });
  revalidatePath(`/content/${id}`);
  revalidatePath("/content");
  return { ok: true };
}

export async function deleteContent(id: string) {
  await requireContentOwner(id, await requireUser());
  await prisma.contentItem.delete({ where: { id } });
  revalidatePath("/content");
  return { ok: true };
}

// Inline single-field edit from the detail page (click-to-edit).
const INLINE_FIELD = z.enum(["title", "link", "driveUrl", "brief", "script", "note", "channelId", "status", "startAt", "publishAt", "responsibleId", "doerId", "reviewerId", "posterId"]);
const CONTENT_ROLE_FIELDS = new Set(["responsibleId", "doerId", "reviewerId", "posterId"]);
export async function updateContentField(id: string, field: unknown, value: unknown) {
  const user = await requireUser();
  const f = INLINE_FIELD.parse(field);
  if (CONTENT_ROLE_FIELDS.has(f) || f === "channelId") await requireContentOwner(id, user);
  const data: Record<string, unknown> = {};
  if (f === "status") data.status = ContentStatus[z.nativeEnum(ContentStatus).parse(value)];
  else if (f === "startAt" || f === "publishAt") data[f] = value ? new Date(z.string().refine((s) => !Number.isNaN(new Date(s).getTime()), "วันที่ไม่ถูกต้อง").parse(value)) : null;
  else if (f === "title") data.title = z.string().trim().min(1).max(200).parse(value);
  else if (f === "channelId" || f.endsWith("Id")) data[f] = value ? z.string().parse(value) : null;
  else data[f] = value ? z.string().max(100000).parse(value) : null; // link / brief / note (note holds rich HTML)

  // ดึงสถานะก่อนแก้ เพื่อแจ้งเตือนเฉพาะตอนมอบหมาย/ย้ายสถานะจริง
  const notifyField = f === "status" || CONTENT_ROLE_FIELDS.has(f);
  const before = notifyField
    ? await prisma.contentItem.findUnique({ where: { id }, select: { status: true, title: true, responsibleId: true, doerId: true, reviewerId: true, posterId: true } })
    : null;

  await prisma.contentItem.update({ where: { id }, data });

  if (before) {
    if (CONTENT_ROLE_FIELDS.has(f) && typeof value === "string" && value) {
      // มอบหมายคนใหม่ที่ยังไม่อยู่บนการ์ด → เด้งกระดิ่ง
      if (!contentRoleIds(before).includes(value)) {
        await notifyContent([value], user.id, "คุณถูกมอบหมายงานคอนเทนต์", before.title, id);
      }
    } else if (f === "status") {
      const next = z.nativeEnum(ContentStatus).parse(value);
      if (next !== before.status) {
        await notifyContent(contentRoleIds(before), user.id, "คอนเทนต์มีการเคลื่อนไหว", `ย้ายไป "${STATUS_META[next].label}": ${before.title}`, id);
      }
    }
  }

  revalidatePath(`/content/${id}`);
  revalidatePath("/content");
  return { ok: true };
}

// Curated content team — the allowlist of users shown in content assignee pickers.
export async function setContentTeam(ids: unknown) {
  await requireUser();
  const arr = z.array(z.string()).max(500).parse(ids);
  const data = JSON.stringify(arr);
  await prisma.contentConfig.upsert({ where: { id: "singleton" }, create: { id: "singleton", teamIds: data }, update: { teamIds: data } });
  revalidatePath("/content/channels");
  revalidatePath("/content");
  return { ok: true };
}

// Reorder draft files within a version (drag-and-drop) — ids in the new order.
export async function reorderContentDraft(contentId: string, ids: unknown) {
  await requireUser();
  const arr = z.array(z.string()).max(200).parse(ids);
  await prisma.$transaction(arr.map((aid, i) => prisma.contentAttachment.update({ where: { id: aid }, data: { order: i } })));
  revalidatePath(`/content/${contentId}`);
  return { ok: true };
}

// QA checklist (ตรวจก่อนโพสต์) — stored as a JSON string; validated loosely.
export async function setContentChecklist(id: string, json: unknown) {
  await requireUser();
  const str = z.string().max(20000).parse(json);
  await prisma.contentItem.update({ where: { id }, data: { checklist: str } });
  revalidatePath(`/content/${id}`);
  return { ok: true };
}

// ── Comments (คอมเมนต์งาน) ───────────────────────────────────────────────
export async function addContentComment(contentItemId: string, body: unknown) {
  const user = await requireUser();
  const text = z.string().trim().min(1).max(5000).parse(body);
  const c = await prisma.contentComment.create({ data: { contentItemId, authorId: user.id, body: text } });
  // คอมเมนต์ในการ์ด → เด้งคนบนการ์ด (ผู้เกี่ยวข้อง + ผู้สร้าง) ยกเว้นคนที่คอมเมนต์
  const item = await prisma.contentItem.findUnique({
    where: { id: contentItemId },
    select: { title: true, createdById: true, responsibleId: true, doerId: true, reviewerId: true, posterId: true },
  });
  if (item) {
    const snippet = text.length > 80 ? `${text.slice(0, 80)}…` : text;
    const actor = user.name ?? "บางคน";
    // คนที่ถูก @mention เด้งก่อน (เจาะจง)
    const mentioned = await resolveContentMentions(text);
    await notifyContent(mentioned, user.id, `${actor} กล่าวถึงคุณในคอนเทนต์`, snippet, contentItemId);
    // คนบนการ์ด (ผู้เกี่ยวข้อง + ผู้สร้าง) ที่ยังไม่โดน mention
    const mset = new Set(mentioned);
    const watchers = [...contentRoleIds(item), item.createdById].filter((x): x is string => !!x && !mset.has(x));
    await notifyContent(watchers, user.id, `${actor} คอมเมนต์ในคอนเทนต์`, snippet, contentItemId);
  }
  revalidatePath(`/content/${contentItemId}`);
  return { ok: true, id: c.id };
}

export async function deleteContentComment(id: string) {
  await requireUser();
  const c = await prisma.contentComment.delete({ where: { id }, select: { contentItemId: true } });
  revalidatePath(`/content/${c.contentItemId}`);
  return { ok: true };
}

export async function deleteContentAttachment(id: string) {
  await requireUser();
  const att = await prisma.contentAttachment.delete({ where: { id }, select: { contentItemId: true } });
  revalidatePath(`/content/${att.contentItemId}`);
  return { ok: true };
}

// Set (or clear, when postsPerWeek <= 0) the weekly posting goal for a page or channel.
export async function setContentGoal(scope: { pageId?: string | null; channelId?: string | null }, postsPerWeek: number) {
  await requireUser();
  const ppw = Math.max(0, Math.min(100, Math.round(postsPerWeek || 0)));
  if (scope.channelId) {
    if (ppw <= 0) await prisma.contentGoal.deleteMany({ where: { channelId: scope.channelId } });
    else await prisma.contentGoal.upsert({ where: { channelId: scope.channelId }, create: { channelId: scope.channelId, postsPerWeek: ppw }, update: { postsPerWeek: ppw } });
  } else if (scope.pageId) {
    if (ppw <= 0) await prisma.contentGoal.deleteMany({ where: { pageId: scope.pageId } });
    else await prisma.contentGoal.upsert({ where: { pageId: scope.pageId }, create: { pageId: scope.pageId, postsPerWeek: ppw }, update: { postsPerWeek: ppw } });
  }
  revalidatePath("/content");
  return { ok: true };
}
