"use server";

import { z } from "zod";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { encryptMeta, encryptSecret, decryptSecret, hashPin, verifyPin, randomSaltB64 } from "@/lib/vault-crypto";
import { parseStore, serializeStore, type VaultStore, type ClientVaultEntry } from "@/lib/vault";
import { getProjectAccess } from "@/lib/projects/access";

async function gate(projectId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const access = await getProjectAccess(projectId, session.user.id, session.user.role);
  if (!access || !access.caps.has("vault.access")) throw new Error("Forbidden");
  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { vault: true } });
  if (!p) throw new Error("Forbidden");
  return { vault: p.vault, userId: session.user.id };
}

// Passphrase: 4–64 chars, any printable characters (so a numeric PIN OR a strong passphrase both work).
const PIN_RE = /^.{4,64}$/;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

async function audit(userId: string, projectId: string, action: string, metadata?: Record<string, string>) {
  await prisma.auditLog.create({ data: { userId, action: `vault.${action}`, entity: "project", entityId: projectId, metadata: metadata ?? undefined } });
}

async function save(projectId: string, store: VaultStore) {
  await prisma.project.update({ where: { id: projectId }, data: { vault: serializeStore(store) } });
  revalidatePath("/projects");
}

// Verify PIN with lockout accounting. Returns the store on success; throws on lock / wrong PIN.
async function checkPin(projectId: string, store: VaultStore, pin: string) {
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
    await save(projectId, store);
    throw new Error(fails >= MAX_FAILS ? "ใส่รหัสผิดเกินกำหนด ตู้เซฟถูกล็อก 15 นาที" : `รหัสไม่ถูกต้อง (เหลืออีก ${MAX_FAILS - fails} ครั้ง)`);
  }
  if (store.pin.fails || store.pin.lockedUntil) { store.pin.fails = 0; store.pin.lockedUntil = undefined; await save(projectId, store); }
  return store;
}

// Set the vault passphrase for the first time.
export async function setVaultPin(projectId: string, pin: string) {
  const { vault, userId } = await gate(projectId);
  if (!PIN_RE.test(pin)) throw new Error("รหัสต้องยาว 4–64 ตัวอักษร");
  const existing = parseStore(vault);
  if (existing?.pin) throw new Error("ตั้งรหัสไว้แล้ว");
  const salt = randomSaltB64();
  const store: VaultStore = {
    v: 1,
    pin: { salt, hash: hashPin(pin, salt) },
    kdf: { salt: randomSaltB64() },
    entries: existing?.entries ?? [],
  };
  await save(projectId, store);
  await audit(userId, projectId, "set-pin");
  return { ok: true };
}

// Unlock the vault for this session (client keeps the passphrase in memory only).
export async function verifyVaultPin(projectId: string, pin: string) {
  const { vault, userId } = await gate(projectId);
  const store = parseStore(vault);
  if (!store?.pin) return { ok: false };
  await checkPin(projectId, store, pin); // throws on wrong / locked
  await audit(userId, projectId, "unlock");
  return { ok: true };
}

const entrySchema = z.object({
  label: z.string().trim().min(1).max(120),
  username: z.string().trim().max(200).optional().default(""),
  url: z.string().trim().max(2000).optional().default(""),
  note: z.string().trim().max(2000).optional().default(""),
  secret: z.string().max(2000).optional().default(""),
});

export async function addVaultEntry(projectId: string, pin: string, input: unknown) {
  const { vault, userId } = await gate(projectId);
  const store = parseStore(vault);
  if (!store?.pin) throw new Error("ยังไม่ได้ตั้งรหัส");
  await checkPin(projectId, store, pin);
  const data = entrySchema.parse(input);
  const id = randomUUID();
  store.entries.push({
    id,
    meta: encryptMeta(JSON.stringify({ label: data.label, username: data.username, url: data.url, note: data.note })),
    secret: data.secret ? encryptSecret(pin, store.kdf.salt, data.secret) : "",
  });
  await save(projectId, store);
  await audit(userId, projectId, "add", { label: data.label });
  const entry: ClientVaultEntry = { id, label: data.label, username: data.username, url: data.url, note: data.note, hasSecret: !!data.secret };
  return { ok: true, entry };
}

// Edit an existing entry. If `changeSecret` is false the stored password is kept as-is.
export async function updateVaultEntry(projectId: string, pin: string, entryId: string, input: unknown, changeSecret: boolean) {
  const { vault, userId } = await gate(projectId);
  const store = parseStore(vault);
  if (!store?.pin) throw new Error("ยังไม่ได้ตั้งรหัส");
  await checkPin(projectId, store, pin);
  const data = entrySchema.parse(input);
  const e = store.entries.find((x) => x.id === entryId);
  if (!e) throw new Error("ไม่พบรายการ");
  e.meta = encryptMeta(JSON.stringify({ label: data.label, username: data.username, url: data.url, note: data.note }));
  if (changeSecret) e.secret = data.secret ? encryptSecret(pin, store.kdf.salt, data.secret) : "";
  await save(projectId, store);
  await audit(userId, projectId, "update", { label: data.label });
  const entry: ClientVaultEntry = { id: entryId, label: data.label, username: data.username, url: data.url, note: data.note, hasSecret: changeSecret ? !!data.secret : !!e.secret };
  return { ok: true, entry };
}

// Reveal a single password — only after the passphrase is verified server-side.
export async function revealVaultSecret(projectId: string, entryId: string, pin: string) {
  const { vault, userId } = await gate(projectId);
  const store = parseStore(vault);
  if (!store?.pin) throw new Error("ยังไม่ได้ตั้งรหัส");
  await checkPin(projectId, store, pin);
  const e = store.entries.find((x) => x.id === entryId);
  if (!e) throw new Error("ไม่พบรายการ");
  if (!e.secret) return { secret: "" };
  const secret = decryptSecret(pin, store.kdf.salt, e.secret);
  if (secret === null) throw new Error("ถอดรหัสไม่สำเร็จ");
  await audit(userId, projectId, "reveal", { entryId });
  return { secret };
}

export async function deleteVaultEntry(projectId: string, entryId: string) {
  const { vault, userId } = await gate(projectId);
  const store = parseStore(vault);
  if (!store) return { ok: true };
  store.entries = store.entries.filter((x) => x.id !== entryId);
  await save(projectId, store);
  await audit(userId, projectId, "delete", { entryId });
  return { ok: true };
}
