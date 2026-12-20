import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { filterNotifiableUsers } from "@/lib/notifications/should-notify";
import { startOfMonth, endOfMonth, subMonths, lastDayOfMonth } from "date-fns";
import { getPersonKpi, getKpiScorecard } from "@/lib/kpi";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 300;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Only run on last day of month
  const now = new Date();
  const last = lastDayOfMonth(now);
  if (now.getDate() !== last.getDate()) {
    return NextResponse.json({ skipped: "not last day of month" });
  }

  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const nextStart = startOfMonth(subMonths(now, -1));

  const allUsers = await prisma.user.findMany({
    where: { active: true, status: "APPROVED", lineUserId: { not: null } },
    select: { id: true, name: true, lineUserId: true, active: true },
  });
  const users = await filterNotifiableUsers(allUsers, now);

  let sent = 0;
  for (const u of users) {
    try {
      const kpi = await getPersonKpi(u.id);
      const { summary } = await getKpiScorecard(u.id, kpi, "month");
      const [tasksDone, goalsAchieved, goalsTotal] = await Promise.all([
        prisma.task.count({
          where: { assigneeId: u.id, status: "DONE", completedAt: { gte: monthStart, lte: monthEnd } },
        }),
        prisma.goal.count({
          where: { userId: u.id, status: "ACHIEVED", periodStart: { gte: monthStart, lte: monthEnd } },
        }),
        prisma.goal.count({
          where: { userId: u.id, periodStart: { gte: monthStart, lte: monthEnd } },
        }),
      ]);

      if (tasksDone === 0 && goalsTotal === 0) continue;

      const msg = [
        `📅 สรุปเดือนที่ผ่านมา — ${u.name ?? ""}`,
        "",
        `✅ งานเสร็จ: ${tasksDone}`,
        `🎯 เป้าหมาย: ${goalsAchieved}/${goalsTotal}`,
        `📊 KPI โอกาสผ่าน: ${summary.overallProbability}%`,
        "",
        `👉 เดือนหน้าเริ่ม ${nextStart.toLocaleDateString("th-TH")} — ตั้งเป้าใหม่กัน!`,
        "",
        `→ ${APP_HOST}/dashboard`,
      ].join("\n");

      if (u.lineUserId) {
        await linePush(u.lineUserId, msg);
        sent++;
      }
    } catch (e) {
      console.error("month-end fail:", u.id, e);
    }
  }
  return NextResponse.json({ sent, totalUsers: users.length });
}
