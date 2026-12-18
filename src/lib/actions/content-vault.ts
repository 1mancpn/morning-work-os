"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { encryptMeta, encryptSecret, decryptSecret, hashPin, verifyPin, randomSaltB64 } from "@/lib/vault-crypto";
import {
  CONTENT_VAULT_ID,
  parseContentStore,
  serializeContentStore,
  type ContentVaultStore,
  type ClientChannelCred,
} from "@/lib/content-vault";

// Exactly 6 digits.
const PIN_RE = /^\d{6}$/;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

async function gate() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const row = await prisma.contentVault.findUnique({ where: { id: CONTENT_VAULT_ID }, select: { data: true } });
  return { data: row?.data ?? null, userId: session.user.id };
}

async function audit(userId: string, action: string, metadata?: Record<string, string>) {
  await prisma.auditLog.create({ data: { userId, action: `content-vault.${action}`, entity: "content-vault", entityId: CONTENT_VAULT_ID, metadata: metadata ?? undefined } });
}

async function save(store: ContentVaultStore) {
  const data = serializeContentStore(store);
  await prisma.contentVault.upsert({ where: { id: CONTENT_VAULT_ID }, create: { id: CONTENT_VAULT_ID, data }, update: { data } });
  revalidatePath("/content/channels");
}

// Verify PIN with lockout accounting. Returns the store on success; throws on lock / wrong PIN.
async function checkPin(store: ContentVaultStore, pin: string) {
  if (!store.pin) throw new Error("ยังไม่ได้ตั้งรหัสตู้เซฟ");
  const now = Date.now();
  if (store.pin.lockedUntil && store.pin.lockedUntil > now) {
    const mins = Math.ceil((store.pin.lockedUntil - now) / 60000);
    throw new Error(`ใส่รหัสผิดหลายครั้ง ตู้เซฟถูกล็อก กรุณารออีก ${mins} นาที`);
  }
  if (!verifyPin(pin, store.pin.salt, store.pin.hash)) {
    const fails = (store.pin.fails ?? 0) + 1;
    store.pin.fails = fails;
    if (fails >= MAX_FAILS) { store.pin.lockedUntil = now + LOCK_MS; store.pin.fails = 0; }
    await save(store);
    throw new Error(fails >= MAX_FAILS ? "ใส่รหัสผิดเกินกำหนด ตู้เซฟถูกล็อก 15 นาที" : `รหัสไม่ถูกต้อง (เหลืออีก ${MAX_FAILS - fails} ครั้ง)`);
  }
  if (store.pin.fails || store.pin.lockedUntil) { store.pin.fails = 0; store.pin.lockedUntil = undefined; await save(store); }
  return store;
}

// Whether a PIN has been set (so the UI knows to show "set" vs "unlock").
export async function contentVaultStatus() {
  const { data } = await gate();
  const store = parseContentStore(data);
  return { hasPin: !!store?.pin };
}

// Set the shared 6-digit PIN for the first time.
export async function setContentVaultPin(pin: string) {
  const { data, userId } = await gate();
  if (!PIN_RE.test(pin)) throw new Error("PIN ต้องเป็นตัวเลข 6 หลัก");
  const existing = parseContentStore(data);
  if (existing?.pin) throw new Error("ตั้ง PIN ไว้แล้ว");
  const salt = randomSaltB64();
  const store: ContentVaultStore = {
    v: 1,
    pin: { salt, hash: hashPin(pin, salt) },
    kdf: { salt: randomSaltB64() },
    entries: existing?.entries ?? [],
  };
  await save(store);
  await audit(userId, "set-pin");
  return { ok: true };
}

// Unlock for this session (client keeps the PIN in memory only).
export async function verifyContentVaultPin(pin: string) {
  const { data, userId } = await gate();
  const store = parseContentStore(data);
  if (!store?.pin) return { ok: false };
  await checkPin(store, pin); // throws on wrong / locked
  await audit(userId, "unlock");
  return { ok: true };
}

const credSchema = z.object({
  username: z.string().trim().max(200).optional().default(""),
  note: z.string().trim().max(2000).optional().default(""),
  secret: z.string().max(2000).optional().default(""),
});

// Create or update the credential for one channel. If `changeSecret` is false the stored password is kept.
export async function setChannelCred(pin: string, channelId: string, input: unknown, changeSecret: boolean) {
  const { data, userId } = await gate();
  const store = parseContentStore(data);
  if (!store?.pin) throw new Error("ยังไม่ได้ตั้ง PIN");
  await checkPin(store, pin);
  const d = credSchema.parse(input);
  const meta = encryptMeta(JSON.stringify({ username: d.username, note: d.note }));
  let e = store.entries.find((x) => x.channelId === channelId);
  if (!e) { e = { channelId, meta: "", secret: "" }; store.entries.push(e); }
  e.meta = meta;
  if (changeSecret) e.secret = d.secret ? encryptSecret(pin, store.kdf.salt, d.secret) : "";
  await save(store);
  await audit(userId, "set", { channelId });
  const cred: ClientChannelCred = { channelId, username: d.username, note: d.note, hasSecret: changeSecret ? !!d.secret : !!e.secret };
  return { ok: true, cred };
}

// Reveal a single channel password — only after the PIN is verified server-side.
export async function revealChannelSecret(channelId: string, pin: string) {
  const { data, userId } = await gate();
  const store = parseContentStore(data);
  if (!store?.pin) throw new Error("ยังไม่ได้ตั้ง PIN");
  await checkPin(store, pin);
  const e = store.entries.find((x) => x.channelId === channelId);
  if (!e || !e.secret) return { secret: "" };
  const secret = decryptSecret(pin, store.kdf.salt, e.secret);
  if (secret === null) throw new Error("ถอดรหัสไม่สำเร็จ");
  await audit(userId, "reveal", { channelId });
  return { secret };
}

export async function deleteChannelCred(channelId: string) {
  const { data, userId } = await gate();
  const store = parseContentStore(data);
  if (!store) return { ok: true };
  store.entries = store.entries.filter((x) => x.channelId !== channelId);
  await save(store);
  await audit(userId, "delete", { channelId });
  return { ok: true };
}
