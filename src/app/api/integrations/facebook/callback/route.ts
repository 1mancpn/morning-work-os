import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { redis } from "@/lib/redis";
import { fbConnectFromCode, appBaseUrl } from "@/lib/integrations/facebook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Build the redirect against the PUBLIC origin — behind the Caddy proxy req.url
// is http://localhost:3000, which would otherwise leak into the redirect.
const back = (_req: Request, qs: string) =>
  NextResponse.redirect(new URL(`/content/channels?${qs}`, appBaseUrl()));

// Step 2: Facebook redirects here with ?code & ?state.
//
// NOTE: we do NOT re-check the NextAuth session here. This request is a
// cross-site top-level navigation from facebook.com, so the session cookie may
// not accompany it. CSRF protection instead comes from `state`: a random,
// single-use token created by /connect (which DID require an authenticated
// admin) and stored in Redis. The actual token save is done by a same-site
// server action that re-verifies the admin session — so nothing is trusted to
// the callback beyond "a valid connect flow was started by user X".
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (url.searchParams.get("error")) return back(req, "fberror=denied");
  if (!code || !state) return back(req, "fberror=missing");

  const raw = await redis.get(`fbstate:${state}`);
  if (!raw) return back(req, "fberror=expired");
  await redis.del(`fbstate:${state}`);
  const { channelId, userId } = JSON.parse(raw) as { channelId: string; userId: string };

  let pages;
  try {
    ({ pages } = await fbConnectFromCode(code));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "connect failed";
    return back(req, `fberror=${encodeURIComponent(msg)}`);
  }
  if (!pages.length) return back(req, "fberror=nopages");

  const pickKey = randomBytes(16).toString("hex");
  await redis.set(
    `fbpick:${pickKey}`,
    JSON.stringify({ channelId, userId, pages }),
    "EX",
    600,
  );

  return back(req, `fbpick=${pickKey}`);
}
