// คำนวณ deadline ของ SLA แบบ business-hours: เดินเวลาไปข้างหน้าทีละนาทีทำการ
// ข้ามเสาร์-อาทิตย์ + วันหยุดบริษัท (ผ่าน isWorkingDay) และนับเฉพาะช่วง WORK_START_HOUR..WORK_END_HOUR
// container รัน TZ=Asia/Bangkok -> Date#getHours() = ชั่วโมงไทย

import { addDays, setHours, setMinutes, setSeconds, setMilliseconds } from "date-fns";
import { isWorkingDay } from "@/lib/notifications/should-notify";
import { WORK_START_HOUR, WORK_END_HOUR } from "@/lib/checkin/workday";

function atHour(d: Date, hour: number): Date {
  return setMilliseconds(setSeconds(setMinutes(setHours(d, hour), 0), 0), 0);
}
function nextWorkdayStart(d: Date): Date {
  return atHour(addDays(d, 1), WORK_START_HOUR);
}

// บวกนาทีทำการให้กับเวลาเริ่มต้น แล้วคืนเวลาครบกำหนด
export async function addBusinessMinutes(start: Date, minutes: number): Promise<Date> {
  let cur = new Date(start);
  let remaining = Math.max(0, minutes);
  let guard = 0; // กันลูปไม่รู้จบ (กรณีวันหยุดติดกันยาว ~3 ปี)
  while (remaining > 0 && guard++ < 1100) {
    if (!(await isWorkingDay(cur))) {
      cur = nextWorkdayStart(cur);
      continue;
    }
    const hour = cur.getHours() + cur.getMinutes() / 60 + cur.getSeconds() / 3600;
    if (hour < WORK_START_HOUR) {
      cur = atHour(cur, WORK_START_HOUR);
      continue;
    }
    if (hour >= WORK_END_HOUR) {
      cur = nextWorkdayStart(cur);
      continue;
    }
    const endOfDay = atHour(cur, WORK_END_HOUR);
    const availMin = (endOfDay.getTime() - cur.getTime()) / 60000;
    if (remaining <= availMin) {
      cur = new Date(cur.getTime() + remaining * 60000);
      remaining = 0;
    } else {
      remaining -= availMin;
      cur = nextWorkdayStart(endOfDay);
    }
  }
  return cur;
}

export type SlaPolicyLike = { firstResponseMin: number; resolutionMin: number };

// คืนกำหนด first-response และ resolution จากนโยบาย SLA
export async function computeSlaDeadlines(
  createdAt: Date,
  policy: SlaPolicyLike,
): Promise<{ firstResponseDue: Date; resolutionDue: Date }> {
  const [firstResponseDue, resolutionDue] = await Promise.all([
    addBusinessMinutes(createdAt, policy.firstResponseMin),
    addBusinessMinutes(createdAt, policy.resolutionMin),
  ]);
  return { firstResponseDue, resolutionDue };
}
