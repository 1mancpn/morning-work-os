"use client";

import Link from "next/link";
import { MonthCalendar } from "@/components/common/month-calendar";
import { PlatformIcon } from "@/components/content/platform-icon";
import { calDate } from "@/components/content/content-card-bits";
import type { Content } from "@/components/content/content-dialog";
import { STATUS_META } from "@/lib/content/meta";
import { cn } from "@/lib/utils";

export function ContentCalendarView({ items, onCreateOn }: { items: Content[]; onCreateOn: (d: Date) => void }) {
  return (
    <MonthCalendar
      items={items}
      getDate={calDate}
      onCreateOn={onCreateOn}
      footerNote="วันในปฏิทินยึดวันลงโพสต์ (ถ้ายังไม่กำหนด จะใช้วันเริ่ม)"
      renderEvent={(c) => (
        <Link href={`/content/${c.id}`} title={c.title}
          className={cn("flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[10px] hover:brightness-125", STATUS_META[c.status].cls)}>
          {c.channel && <PlatformIcon platform={c.channel.platform} className="size-3.5" />}
          <span className="truncate">{c.title}</span>
        </Link>
      )}
    />
  );
}
