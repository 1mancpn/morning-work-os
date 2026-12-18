import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import { publishToPage, commentOnPost } from "@/lib/integrations/facebook";

// Shared publish orchestration used by BOTH the "post now" server action and the
// publish-facebook cron — keep the logic in one place so manual and scheduled
// posts behave identically. This is a plain util (NOT "use server").

type AttachmentLite = {
  url: string;
  isImage: boolean;
  kind: string;
  version: number | null;
  order: number;
  createdAt: Date;
};

/**
 * Pick which images to attach to the post:
 *  - if the item has draft versions, use the images of the LATEST version
 *  - otherwise use plain "file" images
 * Comment attachments are never auto-posted.
 */
export function selectPostImages(attachments: AttachmentLite[]): string[] {
  const images = attachments.filter((a) => a.isImage && a.kind !== "comment");
  const drafts = images.filter((a) => a.kind === "draft" && a.version != null);
  let chosen: AttachmentLite[];
  if (drafts.length) {
    const latest = Math.max(...drafts.map((a) => a.version!));
    chosen = drafts.filter((a) => a.version === latest);
  } else {
    chosen = images.filter((a) => a.kind === "file");
  }
  return chosen
    .sort((a, b) => a.order - b.order || a.createdAt.getTime() - b.createdAt.getTime())
    .map((a) => a.url);
}

// Server-safe mirror of checklist-editor's completion rule (that file is "use
// client"; keep this pure so the cron can use it). An item passes when it has
// reviewers and ALL ticked, else its plain `done` flag. Empty/absent = no gate.
type CkItem = { done?: boolean; reviewers?: { done?: boolean }[] };
export function checklistStatus(value: string | null): { complete: boolean; done: number; total: number } {
  if (!value) return { complete: true, done: 0, total: 0 };
  let arr: unknown;
  try { arr = JSON.parse(value); } catch { return { complete: true, done: 0, total: 0 }; }
  if (!Array.isArray(arr) || arr.length === 0) return { complete: true, done: 0, total: 0 };
  const items = arr as CkItem[];
  const passed = (i: CkItem) => (Array.isArray(i.reviewers) && i.reviewers.length ? i.reviewers.every((r) => !!r.done) : !!i.done);
  const done = items.filter(passed).length;
  return { complete: done === items.length, done, total: items.length };
}

export type PublishOutcome =
  | { ok: true; postId: string; permalink: string | null }
  | { ok: false; error: string; blocked?: boolean };

/**
 * Publish a single ContentItem to its channel's connected Facebook Page.
 * Updates the item row with the result (PUBLISHED + link, or postError).
 */
export async function publishContentItem(itemId: string): Promise<PublishOutcome> {
  const item = await prisma.contentItem.findUnique({
    where: { id: itemId },
    include: {
      channel: true,
      attachments: {
        select: { url: true, isImage: true, kind: true, version: true, order: true, createdAt: true },
      },
    },
  });
  if (!item) return { ok: false, error: "ไม่พบคอนเทนต์" };
  const ch = item.channel;
  if (!ch?.fbPageId || !ch.fbPageToken) {
    return { ok: false, error: "ช่องทางนี้ยังไม่ได้เชื่อม Facebook Page" };
  }

  // Gate: don't post until the pre-post QA checklist is fully passed. Soft block —
  // we DON'T disarm autoPublish, so once the checklist is completed the next cron
  // run will post it.
  const ck = checklistStatus(item.checklist);
  if (!ck.complete) {
    const error = `เช็กลิสต์ตรวจก่อนโพสต์ยังไม่ครบ (${ck.done}/${ck.total}) — ยังไม่โพสต์`;
    await prisma.contentItem.update({ where: { id: itemId }, data: { postError: error } });
    return { ok: false, error, blocked: true };
  }

  const message = (item.caption?.trim() || item.title || "").trim();
  const imageUrls = selectPostImages(item.attachments);

  let pageToken: string;
  try {
    pageToken = decrypt(ch.fbPageToken);
  } catch {
    return { ok: false, error: "โทเค็น Facebook เสียหาย กรุณาเชื่อมต่อใหม่" };
  }

  try {
    const res = await publishToPage({
      pageId: ch.fbPageId,
      pageToken,
      message,
      link: item.link || undefined,
      imageUrls,
    });
    // Best-effort first comment (links/hashtags). The post already succeeded, so
    // a comment failure must NOT fail the publish — just log it.
    const firstComment = item.firstComment?.trim();
    if (firstComment) {
      try {
        await commentOnPost(res.postId, pageToken, firstComment);
      } catch (e) {
        console.error("[fb first-comment]", e instanceof Error ? e.message : e);
      }
    }
    await prisma.contentItem.update({
      where: { id: itemId },
      data: {
        status: "PUBLISHED",
        fbPostId: res.postId,
        fbPostedAt: new Date(),
        link: res.permalink ?? item.link,
        postError: null,
        autoPublish: false,
      },
    });
    return { ok: true, postId: res.postId, permalink: res.permalink };
  } catch (e) {
    const error = e instanceof Error ? e.message : "โพสต์ไม่สำเร็จ";
    // Stop auto-retry and surface the error for a human to fix + re-schedule.
    await prisma.contentItem.update({
      where: { id: itemId },
      data: { postError: error, autoPublish: false },
    });
    return { ok: false, error };
  }
}
