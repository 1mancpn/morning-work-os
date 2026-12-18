import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { startOfWeek } from "date-fns";
import type { KpiScoreRow } from "@/lib/kpi";

let client: Anthropic | null = null;
function getClient() {
  if (client) return client;
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY not set");
  client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

export async function getOrGenerateWeeklyInsight(
  userId: string,
  rows: KpiScoreRow[],
  overallProbability: number,
): Promise<{ summary: string; cached: boolean } | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekStartDate = new Date(weekStart.toISOString().slice(0, 10));

  const existing = await prisma.weeklyInsight.findUnique({
    where: { userId_weekStart: { userId, weekStart: weekStartDate } },
  });
  if (existing) return { summary: existing.summary, cached: true };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, position: true } });
  if (!user) return null;

  const kpiSummary = rows
    .map(
      (r) =>
        `- ${r.label}: ${r.actual} (target ${r.target}, status ${r.status}${r.delta != null ? `, Δ ${r.delta > 0 ? "+" : ""}${r.delta}` : ""})`,
    )
    .join("\n");

  const c = getClient();
  const resp = await c.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 400,
    system:
      "คุณเป็น coach ภายในองค์กรที่ให้ feedback ภาษาไทยสั้นกระชับ (3-4 ประโยค) เป็นกันเอง ตรงประเด็น " +
      "เริ่มด้วยจุดแข็ง แล้วชี้จุดที่ต้องปรับปรุง จบด้วยคำแนะนำทำได้จริง 1 ข้อ " +
      "หลีกเลี่ยงคำทั่วไป พูดตัวเลขชัดเจน อย่าใช้คำว่า 'คุณ' ซ้ำ — ใช้ทีโอน direct",
    messages: [
      {
        role: "user",
        content:
          `พนักงาน: ${user.name ?? "ไม่ระบุ"} (${user.position ?? "พนักงาน"})\n` +
          `โอกาสผ่าน KPI โดยรวม: ${overallProbability}%\n\n` +
          `KPI ช่วงนี้:\n${kpiSummary}\n\n` +
          `สรุป performance + ชี้สิ่งที่ต้องทำเพื่อให้ผ่าน KPI`,
      },
    ],
  });

  const summary = resp.content.find((b) => b.type === "text")?.text?.trim() ?? "";
  if (!summary) return null;

  await prisma.weeklyInsight.create({
    data: { userId, weekStart: weekStartDate, summary },
  });

  return { summary, cached: false };
}
