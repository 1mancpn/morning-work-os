import type { ChannelPlatform, ContentStatus } from "@prisma/client";

export const PLATFORM_LABEL: Record<ChannelPlatform, string> = {
  FACEBOOK: "Facebook",
  INSTAGRAM: "Instagram",
  TIKTOK: "TikTok",
  YOUTUBE: "YouTube",
  LINE: "LINE",
  LINE_OA: "LINE OA",
  WEBSITE: "เว็บไซต์",
  X: "X (Twitter)",
  LEMON8: "Lemon8",
  OTHER: "อื่น ๆ",
};

export const PLATFORM_DOT: Record<ChannelPlatform, string> = {
  FACEBOOK: "bg-blue-500",
  INSTAGRAM: "bg-pink-500",
  TIKTOK: "bg-zinc-200",
  YOUTUBE: "bg-red-500",
  LINE: "bg-green-500",
  LINE_OA: "bg-green-600",
  WEBSITE: "bg-sky-500",
  X: "bg-zinc-400",
  LEMON8: "bg-yellow-400",
  OTHER: "bg-zinc-500",
};

export const STATUS_META: Record<ContentStatus, { label: string; cls: string; dot: string; col: string }> = {
  IDEA: { label: "ไอเดีย", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", dot: "bg-zinc-400", col: "border-t-zinc-400/70" },
  DRAFT: { label: "ร่าง", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", dot: "bg-sky-400", col: "border-t-sky-400/70" },
  IN_PROGRESS: { label: "กำลังทำ", cls: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300", dot: "bg-violet-400", col: "border-t-violet-400/70" },
  REVIEW: { label: "ตรวจสอบข้อมูล", cls: "border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-300", dot: "bg-orange-400", col: "border-t-orange-400/70" },
  NEEDS_REVISION: { label: "รอแก้ไข", cls: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300", dot: "bg-rose-400", col: "border-t-rose-400/70" },
  REVISED: { label: "แก้ไขรอตรวจสอบ", cls: "border-yellow-500/30 bg-yellow-500/10 text-yellow-600 dark:text-yellow-300", dot: "bg-yellow-400", col: "border-t-yellow-400/70" },
  READY: { label: "เสร็จรอเผยแพร่", cls: "border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300", dot: "bg-cyan-400", col: "border-t-cyan-400/70" },
  SCHEDULED: { label: "ตั้งเวลา", cls: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300", dot: "bg-amber-400", col: "border-t-amber-400/70" },
  PUBLISHED: { label: "เผยแพร่แล้ว", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400", col: "border-t-emerald-400/70" },
  CANCELLED: { label: "ยกเลิก", cls: "border-zinc-600/30 bg-zinc-600/10 text-muted-foreground", dot: "bg-zinc-600", col: "border-t-zinc-600/70" },
};

export const STATUS_ORDER: ContentStatus[] = ["IDEA", "DRAFT", "IN_PROGRESS", "REVIEW", "NEEDS_REVISION", "REVISED", "READY", "SCHEDULED", "PUBLISHED", "CANCELLED"];
