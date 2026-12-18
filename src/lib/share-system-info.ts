// System-info panel shown on the public share page: tech stack, front/back links,
// and PIN-gated credentials. Passwords are encrypted at rest (see vault-crypto) and
// only decrypted server-side after a correct PIN — never sent to the client otherwise.

export type SysCredEnc = { id: string; label: string; username: string; secret: string };
export type ShareSysInfo = {
  stack?: string[];
  feUrl?: string | null;
  beUrl?: string | null;
  kdfSalt?: string; // salt for PIN-derived secret encryption
  pin?: { salt: string; hash: string; fails?: number; lockedUntil?: number } | null;
  creds?: SysCredEnc[];
};

// Password-free view safe to send to the browser on initial render.
export type ShareSysInfoPublic = {
  stack: string[];
  feUrl: string | null;
  beUrl: string | null;
  hasPin: boolean;
  creds: { id: string; label: string; username: string }[];
};

export function parseSysInfo(json: string | null | undefined): ShareSysInfo | null {
  if (!json) return null;
  try {
    const o = JSON.parse(json);
    return o && typeof o === "object" ? (o as ShareSysInfo) : null;
  } catch {
    return null;
  }
}

export function sysInfoPublic(json: string | null | undefined): ShareSysInfoPublic | null {
  const s = parseSysInfo(json);
  if (!s) return null;
  const stack = Array.isArray(s.stack) ? s.stack.filter((x) => typeof x === "string") : [];
  const creds = Array.isArray(s.creds) ? s.creds.map((c) => ({ id: c.id, label: c.label, username: c.username })) : [];
  const hasContent = stack.length > 0 || !!s.feUrl || !!s.beUrl || creds.length > 0;
  if (!hasContent) return null;
  return { stack, feUrl: s.feUrl || null, beUrl: s.beUrl || null, hasPin: !!s.pin, creds };
}
