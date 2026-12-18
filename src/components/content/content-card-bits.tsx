import { Play, Send } from "lucide-react";
import { PlatformIcon } from "@/components/content/platform-icon";
import type { Content } from "@/components/content/content-dialog";

// ชิ้นส่วนการ์ดที่ใช้ร่วมกันทั้ง list / kanban / calendar ของ content

// วันที่การ์ดวางในปฏิทิน: ยึดวันลงโพสต์ก่อน ถ้ายังไม่กำหนดใช้วันเริ่ม
export const calDate = (c: Content) => c.publishAt ?? c.startAt;
export const effDate = (c: Content) => c.publishAt ?? c.startAt;

// "25 พ.ค. 69"
export const dm = (d: string) => new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(d));

export function ChannelTag({ c, iconClass }: { c: Content; iconClass?: string }) {
  if (!c.channel) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <PlatformIcon platform={c.channel.platform} className={iconClass} />
      {/* เพจที่จะลง (เด่น) · ตามด้วยช่องทางถ้าต่างกัน */}
      {c.pageName && <span className="font-medium text-foreground">{c.pageName}</span>}
      <span className="text-muted-foreground">{c.pageName && c.pageName !== c.channel.name ? `· ${c.channel.name}` : c.channel.name}</span>
    </span>
  );
}

export function DateChips({ c }: { c: Content }) {
  return (
    <>
      {c.startAt && <span className="inline-flex items-center gap-1 text-muted-foreground"><Play className="size-2.5" /> เริ่ม {dm(c.startAt)}</span>}
      {c.publishAt && <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300/80"><Send className="size-2.5" /> ลง {dm(c.publishAt)}</span>}
    </>
  );
}
