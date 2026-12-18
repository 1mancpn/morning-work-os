import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { auth } from "@/lib/auth";
import { redis } from "@/lib/redis";
import { fbConfigured, fbLoginUrl } from "@/lib/integrations/facebook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Step 1 of the connect flow: an admin picks a channel and is redirected to the
// Facebook login dialog. We stash channelId under a random `state` (10 min TTL)
// so the callback can tie the granted pages back to the right channel.
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!fbConfigured()) {
    return NextResponse.json({ error: "Facebook ยังไม่ได้ตั้งค่า (FB_APP_ID / FB_APP_SECRET)" }, { status: 400 });
  }

  const channelId = new URL(req.url).searchParams.get("channelId");
  if (!channelId) return NextResponse.json({ error: "missing channelId" }, { status: 400 });

  const state = randomBytes(16).toString("hex");
  await redis.set(`fbstate:${state}`, JSON.stringify({ channelId, userId: session.user.id }), "EX", 600);

  return NextResponse.redirect(fbLoginUrl(state));
}
