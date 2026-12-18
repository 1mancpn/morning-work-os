import { decryptMeta } from "@/lib/vault-crypto";

// Stored shape of Project.vault (server-side only).
export type VaultStore = {
  v: 1;
  pin: { salt: string; hash: string; fails?: number; lockedUntil?: number } | null;
  kdf: { salt: string };
  entries: { id: string; meta: string; secret: string }[]; // meta=server-enc JSON, secret=pin-enc password
};

export type VaultEntryMeta = { label: string; username: string; url: string; note: string };

// What the client receives — never includes the decrypted password.
export type ClientVaultEntry = { id: string; label: string; username: string; url: string; note: string; hasSecret: boolean };

export function parseStore(str: string | null | undefined): VaultStore | null {
  if (!str) return null;
  try {
    const o = JSON.parse(str);
    if (o && typeof o === "object" && Array.isArray(o.entries) && o.kdf?.salt) return o as VaultStore;
  } catch {}
  return null;
}

export function serializeStore(store: VaultStore): string {
  return JSON.stringify(store);
}

// Build the safe, password-free view for the client (decrypts only metadata).
export function vaultClientView(str: string | null | undefined): { hasPin: boolean; entries: ClientVaultEntry[] } {
  const store = parseStore(str);
  if (!store) return { hasPin: false, entries: [] };
  const entries: ClientVaultEntry[] = store.entries.map((e) => {
    let m: VaultEntryMeta = { label: "—", username: "", url: "", note: "" };
    const dec = decryptMeta(e.meta);
    if (dec) {
      try { m = { ...m, ...JSON.parse(dec) }; } catch {}
    }
    return { id: e.id, label: m.label, username: m.username, url: m.url, note: m.note, hasSecret: !!e.secret };
  });
  return { hasPin: !!store.pin, entries };
}
