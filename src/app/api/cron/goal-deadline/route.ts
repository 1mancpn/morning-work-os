import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { isWorkingDay, usersOnLeave } from "@/lib/notifications/should-notify";
import { addDays } from "date-fns";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 180;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  if (!(await isWorkingDay(now))) {
    return NextResponse.json({ skipped: "non-working day" });
  }
  const twoDays = addDays(now, 2);

  // Goals that end within 2 days and not yet achieved
  const goals = await prisma.goal.findMany({
    where: {
      status: { in: ["ACTIVE"] },
      progress: { lt: 100 },
      periodEnd: { gte: now, lte: twoDays },
    },
    include: { user: { select: { name: true, lineUserId: true } } },
  });

  // Group by user
  const byUser = new Map<string, typeof goals>();
  for (const g of goals) {
    if (!byUser.has(g.userId)) byUser.set(g.userId, []);
    byUser.get(g.userId)!.push(g);
  }

  const onLeave = await usersOnLeave([...byUser.keys()], now);

  let sent = 0;
  for (const [userId, userGoals] of byUser) {
    if (onLeave.has(userId)) continue;
    const first = userGoals[0];
    if (!first.user.lineUserId) continue;
    try {
      const lines = userGoals.map(
        (g) => `• ${g.title} (${g.progress}% · ${g.scope})`,
      );
      await linePush(
        first.user.lineUserId,
        `⏰ เป้าหมายใกล้ deadline\n\n${lines.join("\n")}\n\n→ ${APP_HOST}/me`,
      );
      sent++;
    } catch (e) {
      console.error("goal deadline reminder fail:", userId, e);
    }
  }
  return NextResponse.json({ sent, totalGoals: goals.length });
}
