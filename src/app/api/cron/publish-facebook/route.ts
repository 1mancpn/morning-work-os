import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { publishContentItem } from "@/lib/content/publish";

export const maxDuration = 180;
export const dynamic = "force-dynamic";

// Scheduled Facebook auto-publish. A host crontab hits this every ~10 min:
//   morning-cron publish-facebook
// It posts every armed ContentItem whose time has come.
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const due = await prisma.contentItem.findMany({
    where: {
      status: "SCHEDULED",
      autoPublish: true,
      publishAt: { lte: now },
      channel: { fbPageId: { not: null }, fbPageToken: { not: null } },
    },
    select: { id: true, title: true },
    orderBy: { publishAt: "asc" },
    take: 25, // safety cap per run
  });

  const results: { id: string; title: string; ok: boolean; error?: string }[] = [];
  for (const item of due) {
    const outcome = await publishContentItem(item.id);
    results.push({
      id: item.id,
      title: item.title,
      ok: outcome.ok,
      ...(outcome.ok ? {} : { error: outcome.error }),
    });
  }

  return NextResponse.json({
    ran: now.toISOString(),
    due: due.length,
    published: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  });
}
