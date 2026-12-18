import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { startOfWeek, endOfWeek } from "date-fns";
import { filterNotifiableUsers } from "@/lib/notifications/should-notify";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 60;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

  const users = await prisma.user.findMany({
    where: { active: true, lineUserId: { not: null }, status: "APPROVED" },
    select: { id: true, name: true, lineUserId: true, active: true },
  });

  const notifiable = await filterNotifiableUsers(users);
  if (notifiable.length === 0) {
    return NextResponse.json({ sent: 0, reason: "non-working day or no users" });
  }

  const goalsThisWeek = await prisma.goal.findMany({
    where: {
      userId: { in: notifiable.map((u) => u.id) },
      scope: "WEEKLY",
      periodStart: { lte: weekEnd },
      periodEnd: { gte: weekStart },
      status: { not: "CANCELLED" },
    },
    select: { userId: true },
  });
  const hasGoal = new Set(goalsThisWeek.map((g) => g.userId));

  const targets = notifiable.filter((u) => !hasGoal.has(u.id));

  let sent = 0;
  for (const u of targets) {
    try {
      const msg = [
        `🎯 สวัสดีวันจันทร์ ${u.name ?? ""}!`,
        "",
        "ยังไม่ได้ตั้งเป้าหมายสัปดาห์นี้ — เริ่มสัปดาห์ด้วยแผนชัดๆ จะได้รู้ว่ากำลังพุ่งไปทางไหน",
        "",
        `→ ${APP_HOST}/dashboard`,
      ].join("\n");
      await linePush(u.lineUserId!, msg);
      sent++;
    } catch (e) {
      console.error("notify-weekly-goal-set fail:", u.id, e);
    }
  }

  return NextResponse.json({ sent, eligible: notifiable.length, missing: targets.length });
}
