import type { DealOutcome, DocType, DocStatus, SupportStatus, SupportPriority } from "@prisma/client";

// ========================= ช่องทางที่ลูกค้า/ดีลเข้ามา (String ใน DB) =========================
export const SOURCE_LABEL: Record<string, string> = {
  LINE: "LINE",
  FB: "Facebook",
  WEB: "เว็บไซต์",
  PHONE: "โทรศัพท์",
  WALK_IN: "Walk-in",
  REFERRAL: "คนแนะนำ",
  OTHER: "อื่น ๆ",
};
export const SOURCE_ORDER: string[] = ["LINE", "FB", "WEB", "PHONE", "WALK_IN", "REFERRAL", "OTHER"];
export const SOURCE_DOT: Record<string, string> = {
  LINE: "bg-green-500",
  FB: "bg-blue-500",
  WEB: "bg-sky-500",
  PHONE: "bg-amber-500",
  WALK_IN: "bg-orange-500",
  REFERRAL: "bg-violet-500",
  OTHER: "bg-zinc-500",
};
export const sourceLabel = (s: string) => SOURCE_LABEL[s] ?? s;
export const sourceDot = (s: string) => SOURCE_DOT[s] ?? "bg-zinc-500";

// ========================= ประเภทกิจกรรม (String ใน DB) =========================
export const ACTIVITY_LABEL: Record<string, string> = {
  CALL: "โทร",
  MEETING: "ประชุม/นัด",
  TASK: "งานที่ต้องทำ",
  NOTE: "บันทึก",
  EMAIL: "อีเมล",
};
export const ACTIVITY_ORDER: string[] = ["CALL", "MEETING", "TASK", "NOTE", "EMAIL"];
export const ACTIVITY_DOT: Record<string, string> = {
  CALL: "bg-sky-500",
  MEETING: "bg-violet-500",
  TASK: "bg-amber-500",
  NOTE: "bg-zinc-500",
  EMAIL: "bg-emerald-500",
};
export const activityLabel = (s: string) => ACTIVITY_LABEL[s] ?? s;

// ========================= เหตุผลที่แพ้ดีล (String ใน DB) =========================
export const LOST_REASON_LABEL: Record<string, string> = {
  PRICE: "ราคาสูงเกินไป",
  COMPETITOR: "เลือกคู่แข่ง",
  NO_BUDGET: "ไม่มีงบ",
  NO_RESPONSE: "ติดต่อไม่ได้/เงียบหาย",
  TIMING: "ยังไม่ถึงเวลา",
  OTHER: "อื่น ๆ",
};
export const LOST_REASON_ORDER: string[] = ["PRICE", "COMPETITOR", "NO_BUDGET", "NO_RESPONSE", "TIMING", "OTHER"];
export const lostReasonLabel = (s: string) => LOST_REASON_LABEL[s] ?? s;

// ========================= หมวดเคสซัพพอร์ต (String ใน DB) =========================
export const SUPPORT_CATEGORY_LABEL: Record<string, string> = {
  QUESTION: "คำถาม",
  REQUEST: "คำร้อง",
  BUG: "ปัญหา/ข้อผิดพลาด",
  FEEDBACK: "Feedback",
  BILLING: "การเงิน/ใบเสร็จ",
  OTHER: "อื่น ๆ",
};
export const SUPPORT_CATEGORY_ORDER: string[] = ["QUESTION", "REQUEST", "BUG", "FEEDBACK", "BILLING", "OTHER"];
export const supportCategoryLabel = (s: string) => SUPPORT_CATEGORY_LABEL[s] ?? s;

// ========================= ช่องทางรับเคส (String ใน DB) =========================
export const SUPPORT_CHANNEL_LABEL: Record<string, string> = {
  LINE: "LINE",
  FB: "Facebook",
  EMAIL: "อีเมล",
  PHONE: "โทรศัพท์",
  WEB: "เว็บไซต์",
  OTHER: "อื่น ๆ",
};
export const SUPPORT_CHANNEL_ORDER: string[] = ["LINE", "FB", "EMAIL", "PHONE", "WEB", "OTHER"];

// ========================= STATUS_META (enums) =========================
type Meta = { label: string; cls: string; dot: string; col: string };

export const DEAL_OUTCOME_META: Record<DealOutcome, Meta> = {
  OPEN: { label: "กำลังดำเนินการ", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", dot: "bg-sky-400", col: "border-t-sky-400/70" },
  WON: { label: "ปิดการขายสำเร็จ", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400", col: "border-t-emerald-400/70" },
  LOST: { label: "ไม่สำเร็จ", cls: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300", dot: "bg-rose-400", col: "border-t-rose-400/70" },
};

export const DOC_TYPE_META: Record<DocType, { label: string; short: string; prefix: string }> = {
  QUOTATION: { label: "ใบเสนอราคา", short: "ใบเสนอราคา", prefix: "QT" },
  INVOICE: { label: "ใบแจ้งหนี้ / ใบกำกับภาษี", short: "ใบกำกับภาษี", prefix: "INV" },
  RECEIPT: { label: "ใบเสร็จรับเงิน", short: "ใบเสร็จ", prefix: "RC" },
};
export const DOC_TYPE_ORDER: DocType[] = ["QUOTATION", "INVOICE", "RECEIPT"];

export const DOC_STATUS_META: Record<DocStatus, Meta> = {
  DRAFT: { label: "ร่าง", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", dot: "bg-zinc-400", col: "border-t-zinc-400/70" },
  SENT: { label: "ส่งแล้ว", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", dot: "bg-sky-400", col: "border-t-sky-400/70" },
  ACCEPTED: { label: "ยอมรับ", cls: "border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300", dot: "bg-cyan-400", col: "border-t-cyan-400/70" },
  PAID: { label: "ชำระแล้ว", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400", col: "border-t-emerald-400/70" },
  VOID: { label: "ยกเลิก", cls: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300", dot: "bg-rose-400", col: "border-t-rose-400/70" },
};

export const SUPPORT_STATUS_META: Record<SupportStatus, Meta> = {
  NEW: { label: "ใหม่", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", dot: "bg-sky-400", col: "border-t-sky-400/70" },
  OPEN: { label: "กำลังดูแล", cls: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300", dot: "bg-amber-400", col: "border-t-amber-400/70" },
  PENDING: { label: "รอลูกค้า", cls: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300", dot: "bg-violet-400", col: "border-t-violet-400/70" },
  RESOLVED: { label: "แก้ไขแล้ว", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400", col: "border-t-emerald-400/70" },
  CLOSED: { label: "ปิดเคส", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", dot: "bg-zinc-400", col: "border-t-zinc-400/70" },
};
export const SUPPORT_STATUS_ORDER: SupportStatus[] = ["NEW", "OPEN", "PENDING", "RESOLVED", "CLOSED"];

export const SUPPORT_PRIORITY_META: Record<SupportPriority, Meta> = {
  LOW: { label: "ต่ำ", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground", dot: "bg-zinc-400", col: "border-t-zinc-400/70" },
  MEDIUM: { label: "ปานกลาง", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", dot: "bg-sky-400", col: "border-t-sky-400/70" },
  HIGH: { label: "สูง", cls: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300", dot: "bg-amber-400", col: "border-t-amber-400/70" },
  URGENT: { label: "ด่วนมาก", cls: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300", dot: "bg-rose-400", col: "border-t-rose-400/70" },
};
export const SUPPORT_PRIORITY_ORDER: SupportPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
