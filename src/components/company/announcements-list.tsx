"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Pin, Trash2, Megaphone } from "lucide-react";
import { deleteAnnouncement } from "@/lib/actions/announcements";
import { toast } from "sonner";
import { formatThaiDate, formatTime, cn } from "@/lib/utils";
import { RichText } from "@/components/common/rich-text";
import type { Announcement } from "@prisma/client";

export function AnnouncementsList({
  announcements,
  unreadIds,
  isAdmin,
}: {
  announcements: Announcement[];
  unreadIds: Set<string>;
  isAdmin: boolean;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  if (announcements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center">
        <Megaphone className="size-10 text-muted-foreground" />
        <p className="mt-3 text-sm text-muted-foreground">ยังไม่มีประกาศ</p>
      </div>
    );
  }

  const del = (id: string) => {
    if (!confirm("ลบประกาศนี้?")) return;
    start(async () => {
      try {
        await deleteAnnouncement(id);
        toast.success("ลบแล้ว");
        router.refresh();
      } catch {
        toast.error("ลบไม่ได้");
      }
    });
  };

  return (
    <div className="space-y-3">
      {announcements.map((a) => {
        const unread = !unreadIds.has(a.id);
        return (
          <Card
            key={a.id}
            className={cn(
              "border bg-tint/[0.02]",
              a.pinned ? "border-amber-500/30 bg-amber-500/[0.03]" : unread ? "border-sky-500/30" : "border-tint/10",
            )}
          >
            <CardContent className="p-4 sm:p-5">
              <div className="mb-2 flex items-start gap-2">
                {a.pinned && <Pin className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300" />}
                <h3 className="flex-1 font-semibold">{a.title}</h3>
                {unread && !a.pinned && (
                  <Badge variant="outline" className="border-sky-500/30 bg-sky-500/10 text-[10px] text-sky-600 dark:text-sky-300">
                    ใหม่
                  </Badge>
                )}
                {isAdmin && (
                  <button onClick={() => del(a.id)} disabled={pending} className="text-muted-foreground hover:text-red-600 dark:text-red-400">
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
              <RichText value={a.body} className="text-sm text-muted-foreground" />
              <div className="mt-3 text-[10px] text-muted-foreground">
                เผยแพร่ {formatThaiDate(a.publishedAt)} {formatTime(a.publishedAt)}
                {a.expiresAt && ` · หมดอายุ ${formatThaiDate(a.expiresAt)}`}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
