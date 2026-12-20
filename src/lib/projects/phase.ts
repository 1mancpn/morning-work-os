import { Hammer, Rocket, Wrench, type LucideIcon } from "lucide-react";

// ช่วง/ระยะของโปรเจกต์ (DEV → GOLIVE → MA) — label/สี/ไอคอนกลาง ใช้ร่วมทั้งการ์ด ฟิลเตอร์ และหน้า CEO
export const PHASE_ORDER = ["DEV", "GOLIVE", "MA"] as const;
export type Phase = (typeof PHASE_ORDER)[number];

export const PHASE_META: Record<string, { label: string; cls: string; dot: string; Icon: LucideIcon }> = {
  DEV: { label: "กำลังพัฒนา", cls: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300", dot: "bg-sky-400", Icon: Hammer },
  GOLIVE: { label: "Go-live", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300", dot: "bg-emerald-400", Icon: Rocket },
  MA: { label: "ดูแลระบบ (MA)", cls: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300", dot: "bg-violet-400", Icon: Wrench },
};

export const phaseMeta = (p?: string | null) => PHASE_META[p ?? "DEV"] ?? PHASE_META.DEV;
