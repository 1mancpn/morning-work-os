"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { workdayRange } from "@/lib/checkin/workday";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { CheckInType, WorkLocation } from "@prisma/client";
import { nearestOffice, formatDistance } from "@/lib/checkin/geofence";
import { clientIpFromHeaders } from "@/lib/checkin/office-network";

const schema = z.object({
  type: z.nativeEnum(CheckInType),
  workLocation: z.nativeEnum(WorkLocation, {
    error: "กรุณาเลือกว่า onsite หรือ WFH",
  }),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  accuracy: z.coerce.number().min(0).optional().nullable(),
  mood: z.coerce.number().int().min(1).max(5).optional().nullable(),
  plan: z.string().optional().nullable(),
  summary: z.string().optional().nullable(),
  blockers: z.string().optional().nullable(),
  needsHelp: z.coerce.boolean().optional(),
});

/**
 * Submit a check-in. Hard limit: one submission per (user, type, workday).
 * If already checked in today for this type → throw — no updates allowed.
 * The "workday" starts at 05:00 Asia/Bangkok (see src/lib/checkin/workday.ts), so an
 * EVENING check-out done after midnight still counts for the previous day up
 * until ตี5 (05:00); from 05:00 onward it's a new day.
 *
 * EVENING (เช็คเอาท์) is gated behind MORNING (เช็คอิน): you cannot check out
 * before you have checked in for the same workday.
 */
export async function submitCheckIn(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = schema.parse(input);

  // วันทำงานเริ่มตี5 — เช็คเอาท์เย็นหลังเที่ยงคืนถึงตี5 ยังนับเป็นวันเดิม (ดู src/lib/checkin/workday.ts)
  const { start: dayStart, end: dayEnd } = workdayRange();

  const todays = await prisma.checkIn.findMany({
    where: {
      userId: session.user.id,
      createdAt: { gte: dayStart, lt: dayEnd },
    },
    select: { id: true, type: true },
  });

  const existing = todays.find((c) => c.type === data.type);
  if (existing) {
    throw new Error(
      data.type === "MORNING"
        ? "เช็คอินเช้าวันนี้แล้ว — พรุ่งนี้ค่อยเช็คอินใหม่"
        : "เช็คอินเย็นวันนี้แล้ว — พรุ่งนี้ค่อยเช็คอินใหม่",
    );
  }

  // เช็คเอาท์เย็นได้ก็ต่อเมื่อเช็คอินเช้าของวันเดียวกันแล้วเท่านั้น
  if (data.type === "EVENING" && !todays.some((c) => c.type === "MORNING")) {
    throw new Error("ต้องเช็คอินเช้าก่อน ถึงจะเช็คอินเย็นได้");
  }

  // Geofence: ONSITE ต้องเปิด GPS และอยู่ในรัศมีออฟฟิศที่อนุญาต (เช็คซ้ำฝั่ง
  // server เสมอ — ห้ามเชื่อ client). WFH ไม่ต้องมีพิกัด.
  if (data.workLocation === "ONSITE") {
    if (data.lat == null || data.lng == null) {
      throw new Error("ต้องเปิดตำแหน่ง (GPS) เพื่อเช็คอินแบบ onsite");
    }
    const near = nearestOffice(data.lat, data.lng);
    if (!near.within) {
      throw new Error(
        `อยู่นอกพื้นที่ออฟฟิศ — ห่างจาก ${near.office.name} ${formatDistance(near.distance)} เช็คอิน onsite ไม่ได้`,
      );
    }
  }

  // เก็บพิกัดเฉพาะ onsite (WFH ไม่เก็บตำแหน่ง)
  const isOnsite = data.workLocation === "ONSITE";
  const lat = isOnsite ? data.lat ?? null : null;
  const lng = isOnsite ? data.lng ?? null : null;
  const accuracy = isOnsite ? data.accuracy ?? null : null;

  // Audit trail (anti-spoof): เก็บ IP จริง (X-Forwarded-For หลัง Caddy) + User-Agent
  // ทุกครั้ง เพื่อให้ตรวจย้อนได้ว่าเช็คอินมาจากเน็ตออฟฟิศหรือไม่
  const h = await headers();
  const ipAddress = clientIpFromHeaders(h);
  const userAgent = h.get("user-agent");

  // Only persist `blockers` if user actually ticked "ต้องการความช่วยเหลือ".
  // Without the flag, the text can be just a plan or notes — don't surface it
  // as a help request on admin views.
  const needsHelp = !!data.needsHelp;
  const record = await prisma.checkIn.create({
    data: {
      userId: session.user.id,
      type: data.type,
      workLocation: data.workLocation,
      lat,
      lng,
      accuracy,
      ipAddress,
      userAgent,
      mood: data.mood,
      plan: data.plan,
      summary: data.summary,
      blockers: needsHelp ? data.blockers : null,
      needsHelp,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: session.user.id,
      action: `checkin.${data.type.toLowerCase()}`,
      entity: "checkin",
      entityId: record.id,
    },
  });

  revalidatePath("/checkin");
  revalidatePath("/dashboard");
  revalidatePath("/ceo/checkins");
  revalidatePath("/", "layout");
  return record;
}
