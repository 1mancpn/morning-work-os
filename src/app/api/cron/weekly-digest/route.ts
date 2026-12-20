import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { filterNotifiableUsers } from "@/lib/notifications/should-notify";
import { getPersonKpi, getKpiScorecard } from "@/lib/kpi";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 300;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const allUsers = await prisma.user.findMany({
    where: { active: true, status: "APPROVED", lineUserId: { not: null } },
    select: { id: true, name: true, lineUserId: true, active: true },
  });
  const users = await filterNotifiableUsers(allUsers);

  let sent = 0;
  let failed = 0;

  for (const u of users) {
    try {
      const kpi = await getPersonKpi(u.id);
      const { rows, summary } = await getKpiScorecard(u.id, kpi, "week");

      const passing = rows.filter((r) => r.status === "good").map((r) => r.label);
      const risky = rows.filter((r) => r.status === "warn" || r.status === "bad");

      if (passing.length === 0 && risky.length === 0) continue;

      const header = `📊 สรุป KPI สัปดาห์ที่ผ่านมา — ${u.name ?? ""}`;
      const overallLine = `🎯 โอกาสผ่านโดยรวม: ${summary.overallProbability}%`;
      const passingLine = passing.length > 0 ? `✅ ผ่าน: ${passing.join(", ")}` : "";
      const riskLines = risky.length > 0
        ? "⚠️ ต้องปรับปรุง:\n" + risky.map((r) => `  • ${r.label}: ${r.actual} (target ${r.target})${r.recommendation ? `\n     💡 ${r.recommendation}` : ""}`).join("\n")
        : "";

      const msg = [header, "", overallLine, "", passingLine, riskLines, "", `→ ${APP_HOST}/me`]
        .filter(Boolean)
        .join("\n");

      if (u.lineUserId) {
        await linePush(u.lineUserId, msg);
        sent++;
      }
    } catch (e) {
      console.error("weekly-digest fail:", u.id, e);
      failed++;
    }
  }

  return NextResponse.json({ sent, failed, totalUsers: users.length });
}
