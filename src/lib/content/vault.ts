import { decryptMeta } from "@/lib/vault-crypto";

// Single shared credential vault for ALL content channels (ตู้เซฟรหัสช่องทาง).
// Stored as JSON in ContentVault.data (id = "singleton"). One PIN guards the
// whole store; each entry is keyed by channelId.
export const CONTENT_VAULT_ID = "singleton";

export type ContentVaultStore = {
  v: 1;
  pin: { salt: string; hash: string; fails?: number; lockedUntil?: number } | null;
  kdf: { salt: string };
  entries: { channelId: string; meta: string; secret: string }[]; // meta=server-enc JSON, secret=pin-enc password
};

export type ContentEntryMeta = { username: string; note: string };

// What the client receives per channel — never includes the decrypted password.
export type ClientChannelCred = { channelId: string; username: string; note: string; hasSecret: boolean };

export function parseContentStore(str: string | null | undefined): ContentVaultStore | null {
  if (!str) return null;
  try {
    const o = JSON.parse(str);
    if (o && typeof o === "object" && Array.isArray(o.entries) && o.kdf?.salt) return o as ContentVaultStore;
  } catch {}
  return null;
}

export function serializeContentStore(store: ContentVaultStore): string {
  return JSON.stringify(store);
}

// Safe, password-free view for the client (decrypts only the username/note metadata).
export function contentVaultClientView(str: string | null | undefined): { hasPin: boolean; creds: ClientChannelCred[] } {
  const store = parseContentStore(str);
  if (!store) return { hasPin: false, creds: [] };
  const creds: ClientChannelCred[] = store.entries.map((e) => {
    let m: ContentEntryMeta = { username: "", note: "" };
    const dec = decryptMeta(e.meta);
    if (dec) {
      try { m = { ...m, ...JSON.parse(dec) }; } catch {}
    }
    return { channelId: e.channelId, username: m.username, note: m.note, hasSecret: !!e.secret };
  });
  return { hasPin: !!store.pin, creds };
}
