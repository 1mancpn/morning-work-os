import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notificationHref } from "@/lib/notifications/href";
import { notificationKind } from "@/lib/notifications/style";

// Polled by the notification bell so new notifications appear without a full
// page reload (the topbar lives in a layout that doesn't re-fetch on navigation).
export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { id: true, subject: true, body: true, payload: true, createdAt: true, readAt: true },
    }),
    prisma.notification.count({ where: { userId: session.user.id, readAt: null } }),
  ]);

  const items = rows.map((n) => ({
    id: n.id,
    subject: n.subject,
    body: n.body,
    href: notificationHref(n.payload, n.subject),
    kind: notificationKind(n.payload, n.subject),
    createdAt: n.createdAt.toISOString(),
    read: n.readAt != null,
  }));

  return NextResponse.json({ items, unread });
}
