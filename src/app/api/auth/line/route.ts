import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const LINE_VERIFY_URL = "https://api.line.me/oauth2/v2.1/verify";
const SESSION_DAYS = 30;

export async function POST(req: Request) {
  const channelId = process.env.LINE_LOGIN_CHANNEL_ID;
  if (!channelId) {
    return NextResponse.json({ error: "line_login_not_configured" }, { status: 500 });
  }

  let idToken: string | undefined;
  try {
    const body = await req.json();
    idToken = body?.idToken;
  } catch {}

  if (!idToken) {
    return NextResponse.json({ error: "missing_id_token" }, { status: 400 });
  }

  // Verify the id_token with LINE — returns the LINE userId in `sub`
  const verifyRes = await fetch(LINE_VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ id_token: idToken, client_id: channelId }).toString(),
  });
  if (!verifyRes.ok) {
    return NextResponse.json({ error: "invalid_id_token" }, { status: 401 });
  }
  const verified = (await verifyRes.json()) as { sub?: string };
  const lineUserId = verified.sub;
  if (!lineUserId) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 401 });
  }

  // Match against existing user — they must have linked LINE previously
  const user = await prisma.user.findUnique({
    where: { lineUserId },
    select: { id: true, status: true, active: true },
  });
  if (!user) {
    return NextResponse.json({ error: "line_not_linked" }, { status: 404 });
  }
  if (!user.active || user.status !== "APPROVED") {
    return NextResponse.json({ error: "user_inactive" }, { status: 403 });
  }

  // Issue a database session that NextAuth's PrismaAdapter understands
  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: { sessionToken, userId: user.id, expires },
  });

  const isSecure =
    req.headers.get("x-forwarded-proto") === "https" ||
    new URL(req.url).protocol === "https:";
  const cookieName = isSecure
    ? "__Secure-authjs.session-token"
    : "authjs.session-token";

  const cookieStore = await cookies();
  cookieStore.set(cookieName, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    expires,
  });

  return NextResponse.json({ ok: true });
}
