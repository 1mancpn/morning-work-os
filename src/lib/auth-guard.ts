// Data-access guard for Server Components (pages AND layouts).
//
// Why every page/layout calls this itself: in the App Router a layout and its
// page render in parallel, so a redirect() in a layout does NOT stop the page
// from running and streaming its data in the RSC payload (that is how
// /internship answered 307 yet still sent ~58 KB of data). Each segment that
// reads private data must check access before it reads anything.
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "@/lib/auth";

export async function requireActiveUser(roles?: readonly Role[]) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.status !== "APPROVED") redirect("/onboarding");
  if (!session.user.active) redirect("/login?error=AccountDisabled");
  if (roles && !roles.includes(session.user.role)) redirect("/dashboard");
  return session;
}

export const ADMIN_ROLES = ["CEO", "ADMIN"] as const satisfies readonly Role[];

/**
 * auth() for Server Actions: returns the session only for APPROVED + active
 * users, otherwise null, so every existing `if (!session?.user) throw` check
 * also rejects pending, rejected and disabled accounts. An action ID can be
 * POSTed to any page (including /onboarding), so this cannot rely on the proxy.
 * Onboarding and rules actions keep plain auth(): pending users need them.
 */
export async function actionSession() {
  const session = await auth();
  if (!session?.user?.id || session.user.status !== "APPROVED" || !session.user.active) return null;
  return session;
}
