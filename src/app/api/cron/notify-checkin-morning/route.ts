import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { startOfDay } from "date-fns";
import { filterNotifiableUsers } from "@/lib/notifications/should-notify";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 60;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const today = startOfDay(new Date());
  const users = await prisma.user.findMany({
    where: { active: true, lineUserId: { not: null }, status: "APPROVED" },
    select: { id: true, name: true, lineUserId: true, active: true },
  });

  const notifiable = await filterNotifiableUsers(users);
  if (notifiable.length === 0) {
    return NextResponse.json({ sent: 0, reason: "non-working day or no users" });
  }

  const checkedToday = await prisma.checkIn.findMany({
    where: {
      userId: { in: notifiable.map((u) => u.id) },
      type: "MORNING",
      createdAt: { gte: today },
    },
    select: { userId: true },
  });
  const checkedSet = new Set(checkedToday.map((c) => c.userId));

  const targets = notifiable.filter((u) => !checkedSet.has(u.id));

  let sent = 0;
  for (const u of targets) {
    try {
      const msg = [
        `🌅 อรุณสวัสดิ์ ${u.name ?? ""}!`,
        "",
        "ยังไม่ได้เช็คอินเช้าวันนี้นะ — เล่าแผนงานและความรู้สึกหน่อย",
        "",
        `→ ${APP_HOST}/checkin`,
      ].join("\n");
      await linePush(u.lineUserId!, msg);
      sent++;
    } catch (e) {
      console.error("notify-checkin-morning fail:", u.id, e);
    }
  }

  return NextResponse.json({ sent, eligible: notifiable.length, missing: targets.length });
}
