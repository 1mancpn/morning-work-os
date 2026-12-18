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

  const goals = await prisma.goal.findMany({
    where: {
      userId: { in: notifiable.map((u) => u.id) },
      scope: "WEEKLY",
      periodStart: { lte: weekEnd },
      periodEnd: { gte: weekStart },
      status: { in: ["ACTIVE", "ACHIEVED"] },
    },
    select: { userId: true, title: true, progress: true, status: true },
  });
  const byUser = new Map<string, typeof goals>();
  for (const g of goals) {
    const arr = byUser.get(g.userId) ?? [];
    arr.push(g);
    byUser.set(g.userId, arr);
  }

  let sent = 0;
  for (const u of notifiable) {
    try {
      const userGoals = byUser.get(u.id) ?? [];
      if (userGoals.length === 0) continue;
      // All achieved? No need to nudge.
      if (userGoals.every((g) => g.status === "ACHIEVED")) continue;
      const avg = Math.round(
        userGoals.reduce((a, g) => a + g.progress, 0) / userGoals.length,
      );
      const achieved = userGoals.filter((g) => g.status === "ACHIEVED").length;
      const lines = userGoals
        .slice(0, 5)
        .map((g) => `${g.status === "ACHIEVED" ? "✅" : "⏳"} ${g.progress}% · ${g.title}`);
      const msg = [
        `📊 ${u.name ?? ""} — สรุปเป้าสัปดาห์นี้`,
        "",
        `เฉลี่ย ${avg}% · บรรลุ ${achieved}/${userGoals.length}`,
        "",
        ...lines,
        "",
        "อย่าลืมอัปเดตความคืบหน้าก่อนสุดสัปดาห์นะ",
        `→ ${APP_HOST}/dashboard`,
      ].join("\n");
      await linePush(u.lineUserId!, msg);
      sent++;
    } catch (e) {
      console.error("notify-weekly-goal-progress fail:", u.id, e);
    }
  }

  return NextResponse.json({ sent, eligible: notifiable.length });
}
