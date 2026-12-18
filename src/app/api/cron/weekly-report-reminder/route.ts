import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { filterNotifiableUsers } from "@/lib/notifications/should-notify";
import { startOfWeek } from "date-fns";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 120;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekStartDate = new Date(weekStart.toISOString().slice(0, 10));

  const allUsers = await prisma.user.findMany({
    where: { active: true, status: "APPROVED", lineUserId: { not: null } },
    select: { id: true, name: true, lineUserId: true, active: true },
  });
  const users = await filterNotifiableUsers(allUsers);

  let sent = 0;
  for (const u of users) {
    const report = await prisma.weeklyReport.findUnique({
      where: { userId_weekStart: { userId: u.id, weekStart: weekStartDate } },
    });
    if (report) continue;
    try {
      if (u.lineUserId) {
        await linePush(
          u.lineUserId,
          `📊 อย่าลืมส่ง Weekly Report\n\nสรุปสัปดาห์นี้: highlights · blockers · สัปดาห์หน้า\n\n→ ${APP_HOST}/dashboard`,
        );
        sent++;
      }
    } catch (e) {
      console.error("weekly report reminder fail:", u.id, e);
    }
  }
  return NextResponse.json({ sent, total: users.length });
}
