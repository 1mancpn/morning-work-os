import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { startOfMonth, endOfMonth } from "date-fns";
import { filterNotifiableUsers } from "@/lib/notifications/should-notify";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 60;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);

  const users = await prisma.user.findMany({
    where: { active: true, lineUserId: { not: null }, status: "APPROVED" },
    select: { id: true, name: true, lineUserId: true, active: true },
  });

  const notifiable = await filterNotifiableUsers(users);
  if (notifiable.length === 0) {
    return NextResponse.json({ sent: 0, reason: "non-working day or no users" });
  }

  const goalsThisMonth = await prisma.goal.findMany({
    where: {
      userId: { in: notifiable.map((u) => u.id) },
      scope: "MONTHLY",
      periodStart: { lte: monthEnd },
      periodEnd: { gte: monthStart },
      status: { not: "CANCELLED" },
    },
    select: { userId: true },
  });
  const hasGoal = new Set(goalsThisMonth.map((g) => g.userId));

  const targets = notifiable.filter((u) => !hasGoal.has(u.id));

  let sent = 0;
  for (const u of targets) {
    try {
      const msg = [
        `📆 ขึ้นเดือนใหม่แล้ว ${u.name ?? ""}!`,
        "",
        "ตั้งเป้าหมายเดือนนี้กัน — โฟกัส 1-3 เป้าหลักที่อยากบรรลุภายในสิ้นเดือน",
        "",
        `→ ${APP_HOST}/dashboard`,
      ].join("\n");
      await linePush(u.lineUserId!, msg);
      sent++;
    } catch (e) {
      console.error("notify-monthly-goal-set fail:", u.id, e);
    }
  }

  return NextResponse.json({ sent, eligible: notifiable.length, missing: targets.length });
}
