import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  listRecentEmails,
  getMessageBody,
  markGmailRead,
} from "@/lib/integrations/gmail";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (id) {
    try {
      const msg = await getMessageBody(session.user.id, id);
      // Mark as read — both locally (for instant UI) and remotely on Gmail
      await Promise.all([
        prisma.emailRead
          .upsert({
            where: {
              userId_messageId: { userId: session.user.id, messageId: id },
            },
            create: { userId: session.user.id, messageId: id },
            update: {},
          })
          .catch(() => null),
        markGmailRead(session.user.id, id),
      ]);
      return NextResponse.json({ message: { ...msg, unread: false } });
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
    }
  }

  const days = Math.max(1, Math.min(30, Number(url.searchParams.get("days") ?? "7")));
  const query = url.searchParams.get("q") ?? undefined;
  try {
    const messages = await listRecentEmails(session.user.id, { sinceDays: days, maxResults: 50, query });
    const localRead = await prisma.emailRead.findMany({
      where: { userId: session.user.id, messageId: { in: messages.map((m) => m.id) } },
      select: { messageId: true },
    });
    const readSet = new Set(localRead.map((r) => r.messageId));
    // Merge local-read into unread flag
    const merged = messages.map((m) => ({ ...m, unread: m.unread && !readSet.has(m.id) }));
    return NextResponse.json({ messages: merged });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
