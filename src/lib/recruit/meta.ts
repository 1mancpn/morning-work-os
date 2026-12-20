import type { RecruitStatus } from "@prisma/client";

// ช่องทางที่จะลงประกาศ — เก็บเป็น String ใน DB (ไม่ใช่ enum) เพื่อเพิ่มทีหลังได้ง่าย
export const SOURCE_LABEL: Record<string, string> = {
  FACEBOOK: "Facebook",
  JOBTHAI: "JobThai",
  JOBSDB: "JobsDB",
  LINKEDIN: "LinkedIn",
  WEBSITE: "เว็บไซต์บริษัท",
  REFERRAL: "คนแนะนำ",
  OTHER: "อื่น ๆ",
};

export const SOURCE_ORDER: string[] = ["FACEBOOK", "JOBTHAI", "JOBSDB", "LINKEDIN", "WEBSITE", "REFERRAL", "OTHER"];

export const SOURCE_DOT: Record<string, string> = {
  FACEBOOK: "bg-blue-500",
  JOBTHAI: "bg-orange-500",
  JOBSDB: "bg-amber-500",
  LINKEDIN: "bg-sky-600",
  WEBSITE: "bg-emerald-500",
  REFERRAL: "bg-violet-500",
  OTHER: "bg-zinc-500",
};

export const sourceLabel = (s: string) => SOURCE_LABEL[s] ?? s;
export const sourceDot = (s: string) => SOURCE_DOT[s] ?? "bg-zinc-500";

export const STATUS_META: Record<RecruitStatus, { label: string; cls: string; dot: string; col: string }> = {
  IDEA: { label: "ไอเดีย", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", dot: "bg-zinc-400", col: "border-t-zinc-400/70" },
  DRAFT: { label: "ร่างประกาศ", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", dot: "bg-sky-400", col: "border-t-sky-400/70" },
  REVIEW: { label: "รอตรวจ", cls: "border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-300", dot: "bg-orange-400", col: "border-t-orange-400/70" },
  APPROVED: { label: "อนุมัติ พร้อมลง", cls: "border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300", dot: "bg-cyan-400", col: "border-t-cyan-400/70" },
  PUBLISHED: { label: "ลงประกาศแล้ว", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400", col: "border-t-emerald-400/70" },
  CLOSED: { label: "ปิดรับ", cls: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300", dot: "bg-violet-400", col: "border-t-violet-400/70" },
  CANCELLED: { label: "ยกเลิก", cls: "border-zinc-600/30 bg-zinc-600/10 text-muted-foreground", dot: "bg-zinc-600", col: "border-t-zinc-600/70" },
};

export const STATUS_ORDER: RecruitStatus[] = ["IDEA", "DRAFT", "REVIEW", "APPROVED", "PUBLISHED", "CLOSED", "CANCELLED"];
