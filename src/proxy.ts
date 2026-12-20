import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

// Default-deny gate in front of every page (Next 16 "proxy", Node.js runtime).
// A page is private unless listed here. Private pages need a session that
// really exists in the DB (not just a cookie with any value), belongs to an
// APPROVED + active user, and has not expired. Anything else gets a plain
// redirect with no page data — the page never renders.
const PUBLIC_EXACT = new Set(["/", "/login"]);
// /share/* and /crm/doc/* are token links meant for guests.
const PUBLIC_PREFIXES = ["/share/", "/crm/doc/"];
// /api/* is private too (answered with 401, not a redirect, so fetch callers
// see a clean error) except routes that authenticate another way or that guest
// share pages embed. Route handlers still check auth themselves.
const PUBLIC_API_PREFIXES = [
  "/api/auth/", // NextAuth + LIFF login
  "/api/webhooks/", // LINE signature
  "/api/cron/", // bearer CRON_SECRET
  "/api/share/", // share token (+ PIN)
  "/api/demo-login", // HMAC link, inert unless DEMO_MODE=1
  "/api/integrations/facebook/callback", // single-use OAuth state
  "/api/avatar/", // images embedded in guest share pages
  "/api/projects/image/",
  "/api/projects/logo/",
  "/api/content/logo/",
];
// Need a real session, but any approval status (the approval flow lives here).
const SESSION_ONLY = ["/onboarding", "/rules"];
// Files in /public are all top-level, so only a single-segment path can be one
// (keeps e.g. /projects/x.png from skipping the check).
const STATIC_FILE = /^\/[^/]+\.(?:ico|png|jpe?g|gif|webp|svg|txt|xml|webmanifest|woff2?|ttf|map)$/i;

const SESSION_COOKIES = [
  "__Secure-authjs.session-token",
  "authjs.session-token",
  "__Secure-next-auth.session-token",
  "next-auth.session-token",
];

const matches = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(prefix + "/");

async function sessionUser(req: NextRequest) {
  for (const name of SESSION_COOKIES) {
    const token = req.cookies.get(name)?.value;
    if (!token) continue;
    const s = await prisma.session.findUnique({
      where: { sessionToken: token },
      select: { expires: true, user: { select: { status: true, active: true } } },
    });
    if (s && s.expires > new Date()) return s.user;
  }
  return null;
}

function noindex(res: NextResponse) {
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    PUBLIC_EXACT.has(pathname) ||
    PUBLIC_PREFIXES.some((p) => pathname.startsWith(p)) ||
    PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p)) ||
    STATIC_FILE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const isApi = pathname.startsWith("/api/");
  const deny = (status: 401 | 403) =>
    noindex(NextResponse.json({ error: status === 401 ? "unauthorized" : "forbidden" }, { status }));

  const toLogin = () => {
    if (isApi) return deny(401);
    const url = new URL("/login", req.url);
    url.searchParams.set("callbackUrl", pathname);
    return noindex(NextResponse.redirect(url));
  };

  let user: Awaited<ReturnType<typeof sessionUser>>;
  try {
    user = await sessionUser(req);
  } catch (err) {
    // DB down: fail closed rather than render private pages unchecked.
    console.error("[proxy] session lookup failed", err);
    return toLogin();
  }
  if (!user) return toLogin();

  if (isApi && (user.status !== "APPROVED" || !user.active)) return deny(403);
  // A disabled employee (approved, then switched off) gets nothing, not even
  // the rules page. Pending users are also inactive, so check status too.
  if (user.status === "APPROVED" && !user.active) {
    return noindex(NextResponse.redirect(new URL("/login?error=AccountDisabled", req.url)));
  }
  if (!SESSION_ONLY.some((p) => matches(pathname, p))) {
    if (user.status !== "APPROVED") return noindex(NextResponse.redirect(new URL("/onboarding", req.url)));
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", pathname);
  return noindex(NextResponse.next({ request: { headers: requestHeaders } }));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
