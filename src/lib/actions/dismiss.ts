"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

export async function dismissGuideBanner() {
  const session = await actionSession();
  if (!session?.user) return;
  await prisma.user.update({
    where: { id: session.user.id },
    data: { guideBannerDismissed: true },
  });
  revalidatePath("/dashboard");
}

export async function dismissWeeklyStatus() {
  const session = await actionSession();
  if (!session?.user) return;
  await prisma.user.update({
    where: { id: session.user.id },
    data: { weeklyStatusDismissedAt: new Date() },
  });
  revalidatePath("/dashboard");
}
