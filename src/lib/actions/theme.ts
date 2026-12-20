"use server";

import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

// Persist the user's light/dark choice on their account so it follows them
// across devices/browsers (localStorage handles same-device instant recall).
export async function setThemePreference(theme: "light" | "dark") {
  const session = await actionSession();
  if (!session?.user?.id) return; // no-op when unauthenticated
  if (theme !== "light" && theme !== "dark") return;
  await prisma.user.update({
    where: { id: session.user.id },
    data: { themePreference: theme },
  });
}
