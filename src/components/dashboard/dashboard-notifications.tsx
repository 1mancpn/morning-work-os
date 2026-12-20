import Link from "next/link";
import { Bell, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { notificationHref } from "@/lib/notifications/href";
import { NOTIF_META, notificationKind } from "@/lib/notifications/style";
import { cn } from "@/lib/utils";

// "สิ่งที่ต้องดู" บนหน้าแรก — แสดง in-app notification ที่ยังไม่อ่านของผู้ใช้
// (surface เดียวกับกระดิ่ง) เพื่อให้ทุกการมอบหมาย/ถูกเลือกบนบอร์ดโผล่หน้าแรกด้วย.
export async function DashboardNotifications({ userId }: { userId: string }) {
  const rows = await prisma.notification.findMany({
    where: { userId, channel: "IN_APP", readAt: null },
    orderBy: { createdAt: "desc" },
    take: 6,
    select: { id: true, subject: true, body: true, payload: true, createdAt: true },
  });
  if (rows.length === 0) return null;

  const fmt = (d: Date) =>
    new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(d);

  return (
    <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
      <div className="mb-2 flex items-center gap-2 px-1">
        <Bell className="size-4 text-amber-500" />
        <h3 className="text-sm font-semibold text-foreground">การแจ้งเตือน</h3>
        <span className="rounded-full bg-amber-500/15 px-1.5 text-[10px] font-semibold tabular-nums text-amber-700 dark:text-amber-200">{rows.length}</span>
      </div>
      <div className="space-y-0.5">
        {rows.map((n) => {
          const meta = NOTIF_META[notificationKind(n.payload, n.subject)];
          return (
            <Link
              key={n.id}
              href={notificationHref(n.payload, n.subject)}
              className={cn("group flex items-stretch gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-tint/[0.05]")}
            >
              <span className={cn("w-1 shrink-0 self-stretch rounded-full", meta.dot)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className={cn("shrink-0 rounded-full border px-1.5 py-px text-[9px] font-medium", meta.chip)}>{meta.label}</span>
                  {n.subject && <div className="truncate text-[13px] font-medium text-foreground">{n.subject}</div>}
                </div>
                {n.body && <div className="truncate text-[11px] text-muted-foreground">{n.body}</div>}
                <div className="text-[10px] text-muted-foreground/70">{fmt(n.createdAt)}</div>
              </div>
              <ArrowRight className="mt-1 size-3.5 shrink-0 self-start text-muted-foreground opacity-0 transition group-hover:opacity-100" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
