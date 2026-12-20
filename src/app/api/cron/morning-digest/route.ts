import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { prioritizeTasks } from "@/lib/integrations/ai";
import { filterNotifiableUsers } from "@/lib/notifications/should-notify";
import { addDays, startOfDay, endOfDay } from "date-fns";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 120;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const todayEnd = endOfDay(now);
  const tomorrowEnd = endOfDay(addDays(now, 1));

  const allUsers = await prisma.user.findMany({
    where: { active: true, lineUserId: { not: null } },
    include: {
      tasks: {
        where: { status: { in: ["TODO", "IN_PROGRESS"] }, source: { not: "JIRA" } },
        orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
        take: 15,
      },
    },
  });
  const users = await filterNotifiableUsers(allUsers, now);

  let sent = 0;
  for (const u of users) {
    try {
      if (u.tasks.length === 0) continue;
      const dueToday = u.tasks.filter((t) => t.dueDate && t.dueDate >= startOfDay(now) && t.dueDate <= todayEnd);
      const dueTomorrow = u.tasks.filter((t) => t.dueDate && t.dueDate > todayEnd && t.dueDate <= tomorrowEnd);

      let summary = "";
      if (u.tasks.length > 0 && process.env.ANTHROPIC_API_KEY) {
        try {
          const r = await prioritizeTasks(u.tasks);
          summary = r.summary;
        } catch {}
      }

      const parts: string[] = [`☀️ อรุณสวัสดิ์ ${u.name ?? ""}!`];
      if (summary) parts.push("", summary);

      if (dueToday.length > 0) {
        parts.push("", `🔥 ครบกำหนดวันนี้ (${dueToday.length}):`);
        parts.push(...dueToday.slice(0, 5).map((t) => `• [${t.priority}] ${t.title}`));
      }
      if (dueTomorrow.length > 0) {
        parts.push("", `⏰ ครบกำหนดพรุ่งนี้ (${dueTomorrow.length}):`);
        parts.push(...dueTomorrow.slice(0, 3).map((t) => `• [${t.priority}] ${t.title}`));
      }
      if (dueToday.length === 0 && dueTomorrow.length === 0 && u.tasks.length > 0) {
        parts.push("", `📋 งานวันนี้ (${u.tasks.length}):`);
        parts.push(
          ...u.tasks.slice(0, 5).map((t, i) => `${i + 1}. [${t.priority}] ${t.title}`),
        );
      }

      parts.push("", `→ ${APP_HOST}/dashboard`);

      if (u.lineUserId) {
        await linePush(u.lineUserId, parts.join("\n"));
        sent++;
      }
    } catch (e) {
      console.error("morning-digest fail:", u.email, e);
    }
  }

  return NextResponse.json({ sent, totalUsers: users.length });
}
