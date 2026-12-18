// DEMO ONLY (active only when DEMO_MODE=1). A personal sign-in link for an allow-listed email:
// /api/demo-login?e=<email>&t=<HMAC-SHA256(DEMO_LINK_SECRET, email), base64url>
// Creates a normal database session for that demo user and sets the Auth.js cookie.
// Does nothing unless DEMO_MODE=1, so the route is inert if this file ever reaches the real app.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

const allowed = () =>
  (process.env.DEMO_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

function demoLinkToken(email: string): string {
  return createHmac("sha256", process.env.DEMO_LINK_SECRET ?? "").update(email.toLowerCase()).digest("base64url");
}

export async function GET(req: NextRequest) {
  const base = process.env.AUTH_URL ?? req.nextUrl.origin;
  const deny = () => NextResponse.redirect(new URL("/login?error=AccessDenied", base));
  if (process.env.DEMO_MODE !== "1" || !process.env.DEMO_LINK_SECRET) return deny();

  const email = (req.nextUrl.searchParams.get("e") ?? "").trim().toLowerCase();
  const token = req.nextUrl.searchParams.get("t") ?? "";
  if (!email || !allowed().includes(email)) return deny();
  const want = Buffer.from(demoLinkToken(email));
  const got = Buffer.from(token);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return deny();

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.active || user.status !== "APPROVED") return deny();

  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000);
  await prisma.session.create({ data: { sessionToken, userId: user.id, expires } });

  const res = NextResponse.redirect(new URL("/dashboard", base));
  res.cookies.set("__Secure-authjs.session-token", sessionToken, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    expires,
  });
  return res;
}
