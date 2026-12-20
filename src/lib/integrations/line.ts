import { createHmac, timingSafeEqual } from "crypto";

const LINE_API = "https://api.line.me/v2/bot";

// Kill-switch: by default the system does NOT send LINE to employees anymore
// (check-in reminders, digests, goal/report nudges, task/kudos/announcement, ฯลฯ).
// The ONLY LINE messages that go out are ones marked `{ force: true }` — currently
// just leave-request alerts to CEO/HR (see src/lib/actions/leaves.ts).
// To re-enable all employee-facing LINE notifications, set
//   LINE_EMPLOYEE_NOTIFICATIONS=on
// in .env.production and `docker compose up -d` (no rebuild needed).
const EMPLOYEE_LINE_ENABLED = process.env.LINE_EMPLOYEE_NOTIFICATIONS === "on";

type LineOpts = { force?: boolean };

// true = ปล่อยให้ส่ง, false = ถูกปิดไว้ (no-op)
function lineAllowed(opts?: LineOpts): boolean {
  return EMPLOYEE_LINE_ENABLED || !!opts?.force;
}

export async function linePush(userId: string, text: string, opts?: LineOpts) {
  if (!lineAllowed(opts)) return null;
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) throw new Error("LINE_CHANNEL_ACCESS_TOKEN not set");

  const res = await fetch(`${LINE_API}/message/push`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      to: userId,
      messages: [{ type: "text", text }],
    }),
  });

  if (!res.ok) {
    throw new Error(`LINE push failed: ${res.status} ${await res.text()}`);
  }
  return res.json();
}

export async function lineFlex(
  userId: string,
  altText: string,
  contents: unknown,
  opts?: LineOpts,
) {
  if (!lineAllowed(opts)) return null;
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) throw new Error("LINE_CHANNEL_ACCESS_TOKEN not set");

  const res = await fetch(`${LINE_API}/message/push`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      to: userId,
      messages: [{ type: "flex", altText, contents }],
    }),
  });
  if (!res.ok) throw new Error(`LINE flex failed: ${res.status} ${await res.text()}`);
  return res.json();
}

export function verifyLineSignature(body: string, signature: string) {
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(body).digest("base64"));
  const given = Buffer.from(signature ?? "");
  // constant-time compare so the signature can't be guessed byte by byte
  return expected.length === given.length && timingSafeEqual(expected, given);
}
