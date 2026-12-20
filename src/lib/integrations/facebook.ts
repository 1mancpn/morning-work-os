import { promises as fs } from "node:fs";
import path from "node:path";
import { APP_URL as SITE_APP_URL } from "@/lib/site-config";

// ── Facebook Graph API integration (Page auto-post) ───────────────────────
//
// Scope of what Facebook actually allows (2024+):
//   • Posting to a Facebook *Page* you manage  → fully supported (this file).
//   • Posting to a personal profile timeline    → removed by FB in 2018.
//   • Posting / sharing into a Group via API     → Groups API shut down 2024.
//     (Group sharing is therefore a manual hand-off — see fbGroups on Channel.)
//
// Tokens: we exchange the OAuth code → long-lived USER token → per-Page token.
// A Page token minted from a long-lived user token does not expire as long as
// the user keeps the permission, so we store it (encrypted) and reuse it.

const GRAPH_VERSION = process.env.FB_GRAPH_VERSION || "v21.0";
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;

const APP_ID = process.env.FB_APP_ID;
const APP_SECRET = process.env.FB_APP_SECRET;

// Permissions needed to list pages and publish to them.
export const FB_SCOPES = ["pages_show_list", "pages_manage_posts", "pages_read_engagement"];

/** True when the server has the Facebook app credentials configured. */
export function fbConfigured(): boolean {
  return Boolean(APP_ID && APP_SECRET);
}

/** Public origin of the app (behind the Caddy proxy req.url is localhost:3000). */
export function appBaseUrl(): string {
  const base =
    process.env.AUTH_URL || process.env.NEXTAUTH_URL || process.env.APP_URL || SITE_APP_URL;
  return base.replace(/\/$/, "");
}

/** The redirect URI registered in the Facebook app (must match exactly). */
export function fbRedirectUri(): string {
  return `${appBaseUrl()}/api/integrations/facebook/callback`;
}

class FacebookError extends Error {}

async function graph<T = unknown>(
  url: string,
  init?: RequestInit & { body?: BodyInit },
): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new FacebookError(`Facebook returned non-JSON (${res.status}): ${text.slice(0, 200)}`);
  }
  const err = (json as { error?: { message?: string; code?: number; error_user_msg?: string } }).error;
  if (err) {
    throw new FacebookError(err.error_user_msg || err.message || `Graph error ${err.code ?? res.status}`);
  }
  if (!res.ok) throw new FacebookError(`Facebook HTTP ${res.status}: ${text.slice(0, 200)}`);
  return json as T;
}

/** Step 1: the Login Dialog URL the admin visits to grant page access. */
export function fbLoginUrl(state: string): string {
  if (!fbConfigured()) throw new FacebookError("FB_APP_ID / FB_APP_SECRET not set");
  const p = new URLSearchParams({
    client_id: APP_ID!,
    redirect_uri: fbRedirectUri(),
    state,
    scope: FB_SCOPES.join(","),
    response_type: "code",
  });
  return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${p.toString()}`;
}

/** Step 2: OAuth code → short-lived user token. */
async function exchangeCode(code: string): Promise<string> {
  const p = new URLSearchParams({
    client_id: APP_ID!,
    client_secret: APP_SECRET!,
    redirect_uri: fbRedirectUri(),
    code,
  });
  const j = await graph<{ access_token: string }>(`${GRAPH}/oauth/access_token?${p.toString()}`);
  return j.access_token;
}

/** Step 3: short-lived → long-lived (~60d) user token. */
async function toLongLived(shortToken: string): Promise<{ token: string; expiresAt: Date | null }> {
  const p = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: APP_ID!,
    client_secret: APP_SECRET!,
    fb_exchange_token: shortToken,
  });
  const j = await graph<{ access_token: string; expires_in?: number }>(
    `${GRAPH}/oauth/access_token?${p.toString()}`,
  );
  // expires_in is seconds from now; many long-lived user tokens report ~60 days.
  const expiresAt = j.expires_in ? new Date(Date.now() + j.expires_in * 1000) : null;
  return { token: j.access_token, expiresAt };
}

export type FbPage = { id: string; name: string; access_token: string };

/** Step 4: list the Pages this user manages (each carries its own page token). */
async function listPages(userToken: string): Promise<FbPage[]> {
  const out: FbPage[] = [];
  let url: string | null =
    `${GRAPH}/me/accounts?fields=id,name,access_token&limit=100&access_token=${encodeURIComponent(userToken)}`;
  // follow paging up to a sane cap
  for (let i = 0; i < 10 && url; i++) {
    const j: { data: FbPage[]; paging?: { next?: string } } = await graph(url);
    out.push(...(j.data || []));
    url = j.paging?.next ?? null;
  }
  return out;
}

/** Full connect flow: code → long-lived user token → managed pages. */
export async function fbConnectFromCode(code: string): Promise<{
  pages: FbPage[];
  userTokenExpiresAt: Date | null;
}> {
  const shortToken = await exchangeCode(code);
  const { token: longToken, expiresAt } = await toLongLived(shortToken);
  const pages = await listPages(longToken);
  return { pages, userTokenExpiresAt: expiresAt };
}

// ── Publishing ────────────────────────────────────────────────────────────

const UPLOAD_DIR = "/app/uploads/content-files";

/** Resolve a stored content-file URL (/api/content/file/<name>) to a disk path. */
function localPathForUrl(url: string): string | null {
  const m = url.match(/\/api\/content\/file\/([a-zA-Z0-9_.-]+)$/);
  if (!m) return null;
  return path.join(UPLOAD_DIR, m[1]);
}

async function fileBlob(url: string): Promise<{ blob: Blob; name: string } | null> {
  const p = localPathForUrl(url);
  if (!p) return null;
  try {
    const buf = await fs.readFile(p);
    return { blob: new Blob([new Uint8Array(buf)]), name: path.basename(p) };
  } catch {
    return null;
  }
}

/** Upload one photo unpublished → returns its media id for an album-style post. */
async function uploadUnpublishedPhoto(pageId: string, pageToken: string, imageUrl: string): Promise<string | null> {
  const f = await fileBlob(imageUrl);
  if (!f) return null;
  const form = new FormData();
  form.append("source", f.blob, f.name);
  form.append("published", "false");
  form.append("access_token", pageToken);
  const j = await graph<{ id: string }>(`${GRAPH}/${pageId}/photos`, { method: "POST", body: form });
  return j.id;
}

export type PublishInput = {
  pageId: string;
  pageToken: string;
  message: string;
  link?: string | null;
  imageUrls?: string[]; // stored content-file urls of images to attach
};

export type PublishResult = { postId: string; permalink: string | null };

/**
 * Publish a post to a Facebook Page.
 *  - no images          → /feed with message (+ optional link preview)
 *  - one image          → /photos with caption (single photo post)
 *  - multiple images    → upload each unpublished, then /feed attached_media
 */
export async function publishToPage(input: PublishInput): Promise<PublishResult> {
  if (!fbConfigured()) throw new FacebookError("Facebook integration not configured");
  const { pageId, pageToken, message } = input;
  const images = (input.imageUrls || []).filter(Boolean);

  let postId: string;

  if (images.length === 0) {
    const form = new FormData();
    form.append("message", message);
    if (input.link) form.append("link", input.link);
    form.append("access_token", pageToken);
    const j = await graph<{ id: string }>(`${GRAPH}/${pageId}/feed`, { method: "POST", body: form });
    postId = j.id;
  } else if (images.length === 1) {
    const f = await fileBlob(images[0]);
    if (!f) throw new FacebookError("ไม่พบไฟล์รูปสำหรับโพสต์");
    const form = new FormData();
    form.append("source", f.blob, f.name);
    form.append("caption", message);
    form.append("access_token", pageToken);
    // /photos returns the photo id and its parent post id
    const j = await graph<{ id: string; post_id?: string }>(`${GRAPH}/${pageId}/photos`, {
      method: "POST",
      body: form,
    });
    postId = j.post_id || j.id;
  } else {
    const mediaIds: string[] = [];
    for (const url of images.slice(0, 10)) {
      const id = await uploadUnpublishedPhoto(pageId, pageToken, url);
      if (id) mediaIds.push(id);
    }
    if (mediaIds.length === 0) throw new FacebookError("อัปโหลดรูปไม่สำเร็จ");
    const form = new FormData();
    form.append("message", message);
    mediaIds.forEach((id, i) => form.append(`attached_media[${i}]`, JSON.stringify({ media_fbid: id })));
    form.append("access_token", pageToken);
    const j = await graph<{ id: string }>(`${GRAPH}/${pageId}/feed`, { method: "POST", body: form });
    postId = j.id;
  }

  let permalink: string | null = null;
  try {
    const j = await graph<{ permalink_url?: string }>(
      `${GRAPH}/${postId}?fields=permalink_url&access_token=${encodeURIComponent(pageToken)}`,
    );
    permalink = j.permalink_url ?? null;
  } catch {
    // permalink is best-effort; the post still succeeded
  }
  return { postId, permalink };
}

/** Add a comment under a published post (e.g. a first comment with links/tags). */
export async function commentOnPost(postId: string, pageToken: string, message: string): Promise<string> {
  const form = new FormData();
  form.append("message", message);
  form.append("access_token", pageToken);
  const j = await graph<{ id: string }>(`${GRAPH}/${postId}/comments`, { method: "POST", body: form });
  return j.id;
}

/** Verify a stored page token still works (used to show connection health). */
export async function fbTokenHealthy(pageId: string, pageToken: string): Promise<boolean> {
  try {
    await graph(`${GRAPH}/${pageId}?fields=id&access_token=${encodeURIComponent(pageToken)}`);
    return true;
  } catch {
    return false;
  }
}
