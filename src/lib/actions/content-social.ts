"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { redis } from "@/lib/redis";
import { encrypt } from "@/lib/crypto";
import { publishContentItem } from "@/lib/content-publish";
import type { FbPage } from "@/lib/integrations/facebook";
import { requireContentOwner } from "@/lib/content-access";

async function requireUser() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  return session.user;
}
async function requireAdmin() {
  const user = await requireUser();
  if (!["CEO", "ADMIN"].includes(user.role)) throw new Error("Forbidden");
  return user;
}

function revalidateContent(itemId?: string) {
  revalidatePath("/content");
  revalidatePath("/content/channels");
  if (itemId) revalidatePath(`/content/${itemId}`);
}

// ── Facebook Page connection (admin) ──────────────────────────────────────

// Finalise the connect flow: the admin picked which managed Page maps to this
// channel. Read the Redis stash from the OAuth callback, encrypt the Page token,
// and store it on the channel.
export async function saveFacebookPageConnection(pickKey: string, fbPageId: string) {
  const user = await requireAdmin();
  const raw = await redis.get(`fbpick:${pickKey}`);
  if (!raw) throw new Error("เซสชันเชื่อมต่อหมดอายุ กรุณาเชื่อม Facebook ใหม่");
  const stash = JSON.parse(raw) as { channelId: string; userId: string; pages: FbPage[] };
  if (stash.userId !== user.id) throw new Error("Forbidden");

  const page = stash.pages.find((p) => p.id === fbPageId);
  if (!page) throw new Error("ไม่พบเพจที่เลือก");

  await prisma.channel.update({
    where: { id: stash.channelId },
    data: {
      platform: "FACEBOOK",
      fbPageId: page.id,
      fbPageName: page.name,
      fbPageToken: encrypt(page.access_token),
      fbConnectedAt: new Date(),
      fbTokenExpiresAt: null, // page tokens from a long-lived user token don't expire
    },
  });
  await redis.del(`fbpick:${pickKey}`);
  revalidateContent();
  return { ok: true, pageName: page.name };
}

export async function disconnectFacebookChannel(channelId: string) {
  await requireAdmin();
  await prisma.channel.update({
    where: { id: channelId },
    data: {
      fbPageId: null,
      fbPageName: null,
      fbPageToken: null,
      fbTokenExpiresAt: null,
      fbConnectedAt: null,
    },
  });
  revalidateContent();
  return { ok: true };
}

// ชื่อกลุ่มไม่บังคับ — แปะแค่ลิงก์ก็พอ
const groupsSchema = z.array(z.object({ name: z.string().trim().max(120).optional().default(""), url: z.string().trim().url() })).max(50);

// Groups to hand-share a published post into (API can't post to groups since 2024).
export async function setChannelFbGroups(channelId: string, groups: unknown) {
  await requireAdmin();
  const parsed = groupsSchema.parse(groups);
  await prisma.channel.update({ where: { id: channelId }, data: { fbGroups: JSON.stringify(parsed) } });
  revalidateContent();
  return { ok: true };
}

// ── Publish / schedule (people on the card or managers) ─────────────────────────────────

export async function updateContentCaption(contentItemId: string, caption: string) {
  await requireContentOwner(contentItemId, await requireUser());
  await prisma.contentItem.update({ where: { id: contentItemId }, data: { caption: caption.slice(0, 5000) } });
  revalidateContent(contentItemId);
  return { ok: true };
}

export async function updateContentFirstComment(contentItemId: string, firstComment: string) {
  await requireContentOwner(contentItemId, await requireUser());
  await prisma.contentItem.update({ where: { id: contentItemId }, data: { firstComment: firstComment.slice(0, 5000) } });
  revalidateContent(contentItemId);
  return { ok: true };
}

const scheduleSchema = z.object({
  caption: z.string().max(5000).optional(),
  publishAt: z.string().datetime(),
});

// Arm auto-publish: stores caption, sets status=SCHEDULED + autoPublish, and the
// publish-facebook cron will post when publishAt passes.
export async function scheduleContentPublish(contentItemId: string, input: unknown) {
  await requireContentOwner(contentItemId, await requireUser());
  const d = scheduleSchema.parse(input);
  const publishAt = new Date(d.publishAt);
  if (isNaN(publishAt.getTime())) throw new Error("เวลาไม่ถูกต้อง");

  const item = await prisma.contentItem.findUnique({
    where: { id: contentItemId },
    select: { channel: { select: { fbPageId: true, fbPageToken: true } } },
  });
  if (!item?.channel?.fbPageId || !item.channel.fbPageToken) {
    throw new Error("ช่องทางของคอนเทนต์นี้ยังไม่ได้เชื่อม Facebook Page");
  }

  await prisma.contentItem.update({
    where: { id: contentItemId },
    data: {
      caption: d.caption?.slice(0, 5000) ?? undefined,
      publishAt,
      status: "SCHEDULED",
      autoPublish: true,
      postError: null,
    },
  });
  revalidateContent(contentItemId);
  return { ok: true };
}

export async function cancelScheduledPublish(contentItemId: string) {
  await requireContentOwner(contentItemId, await requireUser());
  await prisma.contentItem.update({
    where: { id: contentItemId },
    data: { autoPublish: false, status: "READY" },
  });
  revalidateContent(contentItemId);
  return { ok: true };
}

const shareGroupsSchema = z
  .array(z.object({ url: z.string().trim().url(), name: z.string().trim().max(120).optional().default(""), done: z.boolean().optional().default(false) }))
  .max(50);

// Save which groups this post is picked to be hand-shared into (+ done ticks).
export async function updateContentShareGroups(contentItemId: string, groups: unknown) {
  await requireContentOwner(contentItemId, await requireUser());
  const parsed = shareGroupsSchema.parse(groups);
  await prisma.contentItem.update({ where: { id: contentItemId }, data: { shareGroups: JSON.stringify(parsed) } });
  revalidateContent(contentItemId);
  return { ok: true };
}

// Post immediately (manual "โพสต์เลย" button).
export async function publishContentNow(contentItemId: string) {
  await requireContentOwner(contentItemId, await requireUser());
  const outcome = await publishContentItem(contentItemId);
  revalidateContent(contentItemId);
  return outcome;
}
