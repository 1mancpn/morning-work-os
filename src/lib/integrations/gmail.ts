import { prisma } from "@/lib/prisma";

export type GmailMessage = {
  id: string;
  from: string;
  to?: string;
  subject: string;
  snippet: string;
  date: Date;
  labels: string[];
  unread: boolean;
};

export type GmailMessageFull = GmailMessage & { html: string | null; text: string | null };

async function getGoogleAccessToken(userId: string): Promise<string> {
  const account = await prisma.account.findFirst({ where: { userId, provider: "google" } });
  if (!account) throw new Error("ยังไม่ได้เชื่อม Google");
  const now = Math.floor(Date.now() / 1000);
  if (account.access_token && account.expires_at && account.expires_at > now + 60) {
    return account.access_token;
  }
  if (!account.refresh_token) throw new Error("ไม่มี refresh token — กรุณา sign in ใหม่");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.AUTH_GOOGLE_ID!,
      client_secret: process.env.AUTH_GOOGLE_SECRET!,
      grant_type: "refresh_token",
      refresh_token: account.refresh_token,
    }),
  });
  if (!res.ok) throw new Error(`refresh token: ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  await prisma.account.update({
    where: { id: account.id },
    data: { access_token: data.access_token, expires_at: now + data.expires_in },
  });
  return data.access_token;
}

export async function listRecentEmails(
  userId: string,
  opts?: { maxResults?: number; sinceDays?: number; query?: string },
): Promise<GmailMessage[]> {
  const token = await getGoogleAccessToken(userId);
  const max = opts?.maxResults ?? 20;
  const sinceDays = opts?.sinceDays ?? 2;
  const parts = [`in:inbox`, `newer_than:${sinceDays}d`];
  if (opts?.query) parts.push(opts.query);
  const q = encodeURIComponent(parts.join(" "));

  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${max}&q=${q}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!listRes.ok) throw new Error(`Gmail list: ${listRes.status}`);
  const { messages } = (await listRes.json()) as { messages?: Array<{ id: string }> };
  if (!messages?.length) return [];

  const details: Array<GmailMessage | null> = await Promise.all(
    messages.slice(0, max).map(async (m): Promise<GmailMessage | null> => {
      const res = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) return null;
      const msg = (await res.json()) as {
        id: string;
        snippet: string;
        labelIds?: string[];
        internalDate: string;
        payload: { headers: Array<{ name: string; value: string }> };
      };
      const headers = Object.fromEntries(msg.payload.headers.map((h) => [h.name.toLowerCase(), h.value]));
      return {
        id: msg.id,
        from: headers.from ?? "",
        to: headers.to,
        subject: headers.subject ?? "(ไม่มีหัวข้อ)",
        snippet: msg.snippet ?? "",
        date: new Date(Number(msg.internalDate)),
        labels: msg.labelIds ?? [],
        unread: (msg.labelIds ?? []).includes("UNREAD"),
      } satisfies GmailMessage;
    }),
  );

  return details.filter((x): x is GmailMessage => x !== null);
}

export async function getMessageBody(userId: string, messageId: string): Promise<GmailMessageFull> {
  const token = await getGoogleAccessToken(userId);
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error(`Gmail get: ${res.status}`);
  const msg = (await res.json()) as {
    id: string;
    snippet: string;
    labelIds?: string[];
    internalDate: string;
    payload: GmailPayload;
  };

  const headersMap = Object.fromEntries(
    (msg.payload.headers ?? []).map((h) => [h.name.toLowerCase(), h.value]),
  );
  const { html, text } = extractBody(msg.payload);

  // Resolve inline "cid:" image references against message attachments.
  // Gmail HTML emails embed images as <img src="cid:xxx"> pointing to attachment IDs.
  let resolvedHtml = html;
  if (html) {
    const inline = collectInlineAttachments(msg.payload);
    if (inline.size > 0) {
      const needed = new Set<string>();
      html.replace(/src="cid:([^"]+)"/gi, (_m, cid: string) => {
        needed.add(cid);
        return "";
      });
      html.replace(/src='cid:([^']+)'/gi, (_m, cid: string) => {
        needed.add(cid);
        return "";
      });
      const fetched = new Map<string, string>();
      await Promise.all(
        Array.from(needed).map(async (cid) => {
          const att = inline.get(cid);
          if (!att) return;
          try {
            const ar = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}/attachments/${att.attachmentId}`,
              { headers: { Authorization: `Bearer ${token}` } },
            );
            if (!ar.ok) return;
            const data = (await ar.json()) as { data?: string };
            if (!data.data) return;
            fetched.set(cid, `data:${att.mimeType};base64,${data.data.replace(/-/g, "+").replace(/_/g, "/")}`);
          } catch {
            // swallow — image simply won't render
          }
        }),
      );
      resolvedHtml = html.replace(/src=["']cid:([^"']+)["']/gi, (whole, cid: string) => {
        const dataUri = fetched.get(cid);
        return dataUri ? `src="${dataUri}"` : whole;
      });
    }
  }

  return {
    id: msg.id,
    from: headersMap.from ?? "",
    to: headersMap.to,
    subject: headersMap.subject ?? "(ไม่มีหัวข้อ)",
    snippet: msg.snippet ?? "",
    date: new Date(Number(msg.internalDate)),
    labels: msg.labelIds ?? [],
    unread: (msg.labelIds ?? []).includes("UNREAD"),
    html: resolvedHtml,
    text,
  };
}

type InlineAttachment = { attachmentId: string; mimeType: string };

function collectInlineAttachments(payload: GmailPayload): Map<string, InlineAttachment> {
  const map = new Map<string, InlineAttachment>();
  const walk = (p: GmailPayload) => {
    const headers = Object.fromEntries(
      (p.headers ?? []).map((h) => [h.name.toLowerCase(), h.value]),
    );
    const cid = headers["content-id"];
    const attachmentId = p.body?.attachmentId;
    if (cid && attachmentId) {
      // Strip < > from CID if present
      const clean = cid.replace(/^<|>$/g, "");
      map.set(clean, { attachmentId, mimeType: p.mimeType ?? "application/octet-stream" });
    }
    if (p.parts) p.parts.forEach(walk);
  };
  walk(payload);
  return map;
}

type GmailPayload = {
  mimeType?: string;
  headers?: Array<{ name: string; value: string }>;
  body?: { data?: string; size?: number; attachmentId?: string };
  parts?: GmailPayload[];
};

/**
 * Mark a message as read in Gmail (remove UNREAD label).
 * Fails silently — the local EmailRead row is the source of truth for our UI.
 */
export async function markGmailRead(userId: string, messageId: string): Promise<boolean> {
  try {
    const token = await getGoogleAccessToken(userId);
    const res = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ removeLabelIds: ["UNREAD"] }),
      },
    );
    return res.ok;
  } catch {
    return false;
  }
}

function decodeBase64Url(data: string) {
  const b64 = data.replace(/-/g, "+").replace(/_/g, "/");
  try {
    return Buffer.from(b64, "base64").toString("utf-8");
  } catch {
    return "";
  }
}

function extractBody(payload: GmailPayload): { html: string | null; text: string | null } {
  let html: string | null = null;
  let text: string | null = null;

  const walk = (p: GmailPayload) => {
    if (p.mimeType === "text/html" && p.body?.data && !html) {
      html = decodeBase64Url(p.body.data);
    } else if (p.mimeType === "text/plain" && p.body?.data && !text) {
      text = decodeBase64Url(p.body.data);
    }
    if (p.parts) p.parts.forEach(walk);
  };
  walk(payload);

  return { html, text };
}
