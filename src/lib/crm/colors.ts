// แมปชื่อสี (เก็บใน PipelineStage.color ฯลฯ) -> คลาส Tailwind แบบ literal
// ต้องเป็น literal เพราะ Tailwind v4 purge คลาสที่สร้างแบบ dynamic `bg-${c}-500` ทิ้ง
export const COLOR_NAMES = ["sky", "violet", "amber", "orange", "emerald", "rose", "blue", "green", "cyan", "zinc"] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

const DOT: Record<string, string> = {
  sky: "bg-sky-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  orange: "bg-orange-500",
  emerald: "bg-emerald-500",
  rose: "bg-rose-500",
  blue: "bg-blue-500",
  green: "bg-green-500",
  cyan: "bg-cyan-500",
  zinc: "bg-zinc-500",
};

const HEX: Record<string, string> = {
  sky: "#0ea5e9",
  violet: "#8b5cf6",
  amber: "#f59e0b",
  orange: "#f97316",
  emerald: "#10b981",
  rose: "#f43f5e",
  blue: "#3b82f6",
  green: "#22c55e",
  cyan: "#06b6d4",
  zinc: "#71717a",
};

export const colorDot = (c: string) => DOT[c] ?? DOT.zinc;
export const colorHex = (c: string) => HEX[c] ?? HEX.zinc;
