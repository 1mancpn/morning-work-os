"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

// Jira integration disabled — building an in-house task system.
// connect/sync are turned off; disconnect stays available so existing links can
// still be cleared later. Restore the full implementation from git to re-enable.
const JIRA_DISABLED = "ฟีเจอร์เชื่อม Jira ถูกปิดใช้งานชั่วคราว";

export async function connectJira(_input: unknown) {
  void _input;
  throw new Error(JIRA_DISABLED);
}

export async function syncMyJira(): Promise<{ synced: number }> {
  throw new Error(JIRA_DISABLED);
}

export async function disconnectJira() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  await prisma.user.update({
    where: { id: session.user.id },
    data: { jiraHost: null, jiraEmail: null, jiraToken: null, jiraLinkedAt: null },
  });
  await prisma.auditLog.create({
    data: { userId: session.user.id, action: "jira.disconnected", entity: "user", entityId: session.user.id },
  });
  revalidatePath("/settings");
}
