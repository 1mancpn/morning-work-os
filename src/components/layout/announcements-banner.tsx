import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Megaphone, ArrowRight, Pin } from "lucide-react";
import { cn } from "@/lib/utils";
import { descToText } from "@/lib/tasks/desc-text";

export async function AnnouncementsBanner({ userId }: { userId: string }) {
  const now = new Date();
  const announcements = await prisma.announcement.findMany({
    where: {
      OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
    },
    orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
    take: 5,
  });
  if (announcements.length === 0) return null;

  const reads = await prisma.announcementRead.findMany({
    where: { userId, announcementId: { in: announcements.map((a) => a.id) } },
    select: { announcementId: true },
  });
  const readIds = new Set(reads.map((r) => r.announcementId));
  const unread = announcements.filter((a) => !readIds.has(a.id));

  if (unread.length === 0) return null;

  const first = unread[0];

  return (
    <Link
      href="/company"
      className={cn(
        "group flex items-center gap-3 rounded-xl border p-4 transition-colors",
        first.pinned
          ? "border-amber-500/30 bg-gradient-to-r from-amber-500/[0.08] to-transparent hover:border-amber-500/50"
          : "border-sky-500/30 bg-gradient-to-r from-sky-500/[0.06] to-transparent hover:border-sky-500/50",
      )}
    >
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          first.pinned ? "bg-amber-500/20" : "bg-sky-500/15",
        )}
      >
        {first.pinned ? <Pin className="size-5 text-amber-600 dark:text-amber-300" /> : <Megaphone className="size-5 text-sky-600 dark:text-sky-300" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {first.pinned ? "ประกาศปัก" : "ประกาศใหม่"}
          </span>
          {unread.length > 1 && (
            <span className="rounded-full bg-tint/10 px-2 py-0.5 text-[10px] text-muted-foreground">
              +{unread.length - 1} อื่นๆ
            </span>
          )}
        </div>
        <div className="truncate text-sm font-medium">{first.title}</div>
        <div className="line-clamp-1 text-xs text-muted-foreground">{descToText(first.body)}</div>
      </div>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
