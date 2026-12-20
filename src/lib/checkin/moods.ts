import type { EmojiName } from "@/components/common/emoji";

// Shared mood scale — kept in a plain (non-"use client") module so both the
// client check-in form and the server check-in page can import the real array
// (importing a value out of a "use client" module yields a client reference, not data).
export const MOODS: Array<{ n: number; emoji: EmojiName; label: string }> = [
  { n: 1, emoji: "moodTired", label: "แย่" },
  { n: 2, emoji: "moodFrown", label: "ไม่ค่อยดี" },
  { n: 3, emoji: "moodNeutral", label: "ปกติ" },
  { n: 4, emoji: "moodSmile", label: "ดี" },
  { n: 5, emoji: "moodStarStruck", label: "ดีมาก" },
];
