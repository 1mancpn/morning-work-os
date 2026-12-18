"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

export async function markTourSeen() {
  const session = await actionSession();
  if (!session?.user) return;
  await prisma.user.update({
    where: { id: session.user.id },
    data: { hasSeenTour: true },
  });
  revalidatePath("/dashboard");
}
