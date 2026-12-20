"use client";

import { useTransition, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { markNotificationRead, markAllNotificationsRead } from "@/lib/actions/notifications";
import { formatThaiDateShort, formatTime, cn } from "@/lib/utils";
import { NOTIF_META, type NotifKind } from "@/lib/notifications/style";

export type NotiItem = {
  id: string;
  subject: string | null;
  body: string;
  href: string;
  kind?: NotifKind;
  createdAt: string;
  read: boolean;
};

export function NotificationBell({ items: initialItems, unread: initialUnread }: { items: NotiItem[]; unread: number }) {
  const router = useRouter();
  const [, start] = useTransition();
  // Server-rendered data is the seed; we poll /api/notifications so new alerts
  // appear without a full reload (the topbar layout doesn't re-fetch on nav).
  const [items, setItems] = useState<NotiItem[]>(initialItems);
  const [unread, setUnread] = useState<number>(initialUnread);

  const refetch = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      if (Array.isArray(d.items)) setItems(d.items);
      if (typeof d.unread === "number") setUnread(d.unread);
    } catch {}
  }, []);

  useEffect(() => { setItems(initialItems); setUnread(initialUnread); }, [initialItems, initialUnread]);

  useEffect(() => {
    const id = setInterval(refetch, 15000); // poll every 15s
    const onFocus = () => refetch();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(id); window.removeEventListener("focus", onFocus); };
  }, [refetch]);

  const open = (n: NotiItem) => {
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
    }
    start(async () => {
      try {
        if (!n.read) await markNotificationRead(n.id);
      } catch {}
      router.push(n.href);
      router.refresh();
    });
  };

  const readAll = () => {
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnread(0);
    start(async () => {
      try {
        await markAllNotificationsRead();
        router.refresh();
      } catch {}
    });
  };

  return (
    <DropdownMenu onOpenChange={(o) => { if (o) refetch(); }}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="relative flex size-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-tint/5 hover:text-foreground"
          aria-label="การแจ้งเตือน"
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-semibold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-tint/10 px-3 py-2">
          <span className="text-sm font-semibold">การแจ้งเตือน</span>
          {unread > 0 && (
            <button type="button" onClick={readAll} className="flex items-center gap-1 text-[11px] text-sky-600 dark:text-sky-300 hover:underline">
              <CheckCheck className="size-3.5" /> อ่านทั้งหมด
            </button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">ยังไม่มีการแจ้งเตือน</p>
          ) : (
            items.map((n) => {
              const meta = NOTIF_META[n.kind ?? "other"];
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => open(n)}
                  className={cn(
                    "flex w-full gap-2.5 border-b border-tint/5 px-3 py-2.5 text-left transition last:border-0 hover:bg-tint/5",
                    !n.read && "bg-tint/[0.04]",
                  )}
                >
                  {/* color-coded category stripe */}
                  <span className={cn("mt-1 h-full w-1 shrink-0 self-stretch rounded-full", meta.dot)} />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex w-full items-center gap-1.5">
                      <span className={cn("shrink-0 rounded-full border px-1.5 py-px text-[9px] font-medium", meta.chip)}>{meta.label}</span>
                      {!n.read && <span className={cn("size-1.5 shrink-0 rounded-full", meta.dot)} />}
                      <span className="flex-1 truncate text-xs font-medium text-foreground">{n.subject ?? "การแจ้งเตือน"}</span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">{formatThaiDateShort(n.createdAt)} {formatTime(n.createdAt)}</span>
                    </div>
                    <span className="line-clamp-2 text-[11px] text-muted-foreground">{n.body}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
