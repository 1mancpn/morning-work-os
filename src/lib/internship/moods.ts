import type { EmojiName } from "@/components/common/emoji";

export const MOODS: { value: number; name: EmojiName; label: string; tint: string }[] = [
  { value: 1, name: "moodTired", label: "แย่มาก", tint: "bg-red-500/30" },
  { value: 2, name: "moodFrown", label: "ไม่ดี", tint: "bg-orange-500/30" },
  { value: 3, name: "moodNeutral", label: "เฉยๆ", tint: "bg-amber-500/30" },
  { value: 4, name: "moodSmile", label: "ดี", tint: "bg-emerald-500/30" },
  { value: 5, name: "moodStarStruck", label: "ยอดเยี่ยม", tint: "bg-violet-500/30" },
];

export function moodFor(value: number | null | undefined) {
  if (!value) return null;
  return MOODS.find((m) => m.value === value) ?? null;
}

/** Returns true if the logbook entry was written on a different (later) day than the work date. */
export function isBackdatedEntry(date: Date | string, createdAt: Date | string) {
  const d = new Date(date);
  const c = new Date(createdAt);
  const dKey = d.toISOString().slice(0, 10);
  const cKey = c.toISOString().slice(0, 10);
  return dKey < cKey;
}

/** Days late = createdAt date - work date. 0 if same day or future. */
export function backdatedDays(date: Date | string, createdAt: Date | string) {
  const d = new Date(date);
  const c = new Date(createdAt);
  const ms = new Date(c.toISOString().slice(0, 10)).getTime() - new Date(d.toISOString().slice(0, 10)).getTime();
  return Math.max(0, Math.round(ms / 86400000));
}
