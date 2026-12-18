import { startOfDay, subHours, addHours } from "date-fns";

// "วันทำงาน" ของระบบเช็คอินเริ่ม 05:00 (ไม่ใช่เที่ยงคืน) — container รัน TZ=Asia/Bangkok
// ดังนั้น date-fns local = เวลาไทย. ผลคือเช็คเอาท์เย็นหลังเที่ยงคืน "ได้สูงสุดถึงตี5"
// ยังนับเป็นวันทำงานเดิม (ผูกกับเช็คอินเช้าของวันนั้น); ตั้งแต่ตี5 เป็นต้นไปถือเป็นวันใหม่.
export const WORKDAY_START_HOUR = 5;

// เวลาทำการสำหรับคำนวณ SLA (business-hours) — container รัน TZ=Asia/Bangkok
// ดังนั้น Date#getHours() = ชั่วโมงไทย. ใช้ใน src/lib/crm/sla.ts
export const WORK_START_HOUR = 9;
export const WORK_END_HOUR = 18;

// ช่วงเวลา [start, end) ของวันทำงานที่ครอบคลุมเวลา now (start = 05:00 ของวันป้าย, end = 05:00 วันถัดไป)
export function workdayRange(now: Date = new Date()): { start: Date; end: Date } {
  const labelDay = startOfDay(subHours(now, WORKDAY_START_HOUR));
  const start = addHours(labelDay, WORKDAY_START_HOUR);
  const end = addHours(start, 24);
  return { start, end };
}
