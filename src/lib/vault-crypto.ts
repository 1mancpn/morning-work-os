import { createCipheriv, createDecipheriv, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// Per-project credentials vault crypto (ตู้เซฟรหัส).
//
// Threat model / guarantees:
// - Non-secret metadata (label/username/url/note) is encrypted at rest with a
//   key derived from the server's auth secret, so a raw DB dump is not plaintext.
//   It is decrypted server-side and shown to authorized project members.
// - The password value of each entry is encrypted with a key derived from the
//   vault PIN *and* the server secret. Without the correct PIN the password
//   cannot be decrypted even by the server, and it is NEVER sent to the client
//   on page load — only returned by a server action after the PIN is verified.
const SECRET =
  process.env.AUTH_SECRET ||
  process.env.NEXTAUTH_SECRET ||
  process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY ||
  "morning-app-vault-fallback-key";

const SERVER_KEY = scryptSync(SECRET, "morning-vault-salt", 32);

function encWithKey(key: Buffer, plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

function decWithKey(key: Buffer, blob: string | null | undefined): string | null {
  if (!blob) return null;
  try {
    const [ivB, tagB, dataB] = blob.split(":");
    if (!ivB || !tagB || !dataB) return null;
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB, "base64"));
    decipher.setAuthTag(Buffer.from(tagB, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(dataB, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// Non-secret metadata — encrypted with the server key.
export const encryptMeta = (plain: string) => encWithKey(SERVER_KEY, plain);
export const decryptMeta = (blob: string | null | undefined) => decWithKey(SERVER_KEY, blob);

// Password values — encrypted with a key derived from PIN + server secret.
export function deriveSecretKey(pin: string, kdfSaltB64: string): Buffer {
  return scryptSync(`${pin}::${SECRET}`, Buffer.from(kdfSaltB64, "base64"), 32);
}
export const encryptSecret = (pin: string, kdfSaltB64: string, plain: string) => encWithKey(deriveSecretKey(pin, kdfSaltB64), plain);
export const decryptSecret = (pin: string, kdfSaltB64: string, blob: string) => decWithKey(deriveSecretKey(pin, kdfSaltB64), blob);

// PIN verifier (so we can reject a wrong PIN cleanly before attempting decrypt).
export function hashPin(pin: string, saltB64: string): string {
  return scryptSync(pin, Buffer.from(saltB64, "base64"), 32).toString("base64");
}
export function verifyPin(pin: string, saltB64: string, hashB64: string): boolean {
  const a = Buffer.from(hashPin(pin, saltB64), "base64");
  const b = Buffer.from(hashB64, "base64");
  return a.length === b.length && timingSafeEqual(a, b);
}

export const randomSaltB64 = () => randomBytes(16).toString("base64");
