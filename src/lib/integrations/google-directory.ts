import { promises as fs } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";

const AVATAR_DIR = "/app/uploads/avatars";

/**
 * Look up a Workspace admin's Google account, refresh the access_token if it
 * has expired, and return a fresh token. Returns null if no admin/CEO has a
 * usable Google account (e.g. nobody has signed in with the directory scope yet).
 */
export async function getAdminAccessToken(): Promise<string | null> {
  const account = await prisma.account.findFirst({
    where: {
      provider: "google",
      scope: { contains: "admin.directory" },
      user: { role: { in: ["ADMIN", "CEO"] }, active: true },
    },
    orderBy: { expires_at: "desc" },
    select: {
      userId: true,
      access_token: true,
      refresh_token: true,
      expires_at: true,
    },
  });
  if (!account?.access_token) return null;

  const now = Math.floor(Date.now() / 1000);
  const stillValid = account.expires_at && account.expires_at > now + 30;
  if (stillValid) return account.access_token;

  if (!account.refresh_token) return account.access_token; // best effort
  try {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: account.refresh_token,
        client_id: process.env.AUTH_GOOGLE_ID ?? "",
        client_secret: process.env.AUTH_GOOGLE_SECRET ?? "",
      }),
    });
    if (!r.ok) return account.access_token;
    const j = (await r.json()) as { access_token: string; expires_in: number };
    await prisma.account.updateMany({
      where: { userId: account.userId, provider: "google" },
      data: { access_token: j.access_token, expires_at: now + j.expires_in },
    });
    return j.access_token;
  } catch {
    return account.access_token;
  }
}

type DirectoryPhoto = {
  photoData: string; // web-safe base64
  mimeType: string;
};

async function fetchDirectoryPhoto(
  email: string,
  accessToken: string,
): Promise<DirectoryPhoto | null> {
  const r = await fetch(
    `https://admin.googleapis.com/admin/directory/v1/users/${encodeURIComponent(email)}/photos/thumbnail`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (r.status === 404) return null;
  if (!r.ok) {
    const body = await r.text().catch(() => "");
    throw new Error(`directory ${r.status}: ${body.slice(0, 300)}`);
  }
  const json = (await r.json()) as DirectoryPhoto;
  if (!json.photoData) return null;
  return json;
}

function decodeWebSafeBase64(s: string): Buffer {
  const std = s.replace(/-/g, "+").replace(/_/g, "/");
  const padded = std + "=".repeat((4 - (std.length % 4)) % 4);
  return Buffer.from(padded, "base64");
}

function extFor(mimeType: string): string {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "bin";
}

export type SyncResult = {
  total: number;
  updated: string[];
  skippedNoPhoto: string[];
  errors: { email: string; error: string }[];
};

async function writePhotoForUser(
  userId: string,
  email: string,
  photo: DirectoryPhoto,
): Promise<string> {
  const buf = decodeWebSafeBase64(photo.photoData);
  const ext = extFor(photo.mimeType);
  const filename = `${userId}.${ext}`;
  await fs.mkdir(AVATAR_DIR, { recursive: true });
  await fs.writeFile(path.join(AVATAR_DIR, filename), buf);
  const url = `/api/avatar/${filename}`;
  await prisma.user.update({ where: { id: userId }, data: { image: url } });
  return url;
}

/**
 * Pull a single user's Workspace photo. Used for new-employee sign-ins so
 * their avatar shows up immediately without waiting for the daily cron.
 */
export async function syncSingleUserPhoto(
  userId: string,
  email: string,
  accessToken: string,
): Promise<{ status: "updated" | "noPhoto" | "error"; error?: string }> {
  try {
    const photo = await fetchDirectoryPhoto(email, accessToken);
    if (!photo) return { status: "noPhoto" };
    await writePhotoForUser(userId, email, photo);
    return { status: "updated" };
  } catch (err) {
    return { status: "error", error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Pull every active employee's photo from Google Workspace Admin Directory and
 * store it under /app/uploads/avatars/{userId}.{ext}; user.image points at
 * /api/avatar/{file} so the existing Avatar component picks it up.
 *
 * Requires the caller's accessToken to carry admin.directory.user.readonly and
 * the caller to be a Workspace admin.
 */
export async function syncDirectoryPhotos(accessToken: string): Promise<SyncResult> {
  await fs.mkdir(AVATAR_DIR, { recursive: true });

  const users = await prisma.user.findMany({
    where: { active: true, status: "APPROVED" },
    select: { id: true, email: true },
  });

  const result: SyncResult = {
    total: users.length,
    updated: [],
    skippedNoPhoto: [],
    errors: [],
  };

  for (const u of users) {
    const r = await syncSingleUserPhoto(u.id, u.email, accessToken);
    if (r.status === "updated") result.updated.push(u.email);
    else if (r.status === "noPhoto") result.skippedNoPhoto.push(u.email);
    else result.errors.push({ email: u.email, error: r.error ?? "unknown" });
  }

  return result;
}
