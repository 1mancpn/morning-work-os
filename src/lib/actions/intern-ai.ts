"use server";

import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { actionSession } from "@/lib/auth-guard";
import { internPrisma as prisma } from "@/lib/intern-prisma";

const MODEL = "claude-haiku-4-5-20251001";

function getClient() {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY ยังไม่ได้ตั้งค่า");
  return new Anthropic({ apiKey: key });
}

const insightSchema = z.object({
  internshipId: z.string(),
});

/**
 * AI narrative: takes intern's recent logbook + stats, returns
 * a short Thai narrative for mentor about the intern.
 */
export async function generateInternNarrative(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const data = insightSchema.parse(input);
  const client = getClient();

  const internship = await prisma.internship.findUnique({
    where: { id: data.internshipId },
    include: {
      intern: { select: { name: true, nickname: true } },
      university: true,
      logbookEntries: {
        orderBy: { date: "desc" },
        take: 14,
      },
    },
  });
  if (!internship) throw new Error("Internship not found");

  const entriesText = internship.logbookEntries
    .reverse()
    .map(
      (e) =>
        `[${e.date.toISOString().slice(0, 10)} · ${e.hoursWorked}ชม. · mood ${e.mood ?? "-"}/5 · ${e.status}] ${e.summary}${e.blockers ? ` (ติดปัญหา: ${e.blockers})` : ""}`,
    )
    .join("\n");

  const prompt = `คุณคือ mentor coach ที่กำลังสรุปภาพรวมของนักศึกษาฝึกงานให้พี่เลี้ยงในบริษัทอ่าน

นักศึกษา: ${internship.intern.name}${internship.intern.nickname ? ` (${internship.intern.nickname})` : ""}
มหาวิทยาลัย: ${internship.university?.name ?? "-"} ${internship.faculty ?? ""}
ระยะเวลาฝึก: ${internship.startDate?.toISOString().slice(0, 10)} ถึง ${internship.endDate?.toISOString().slice(0, 10)}
ชั่วโมงตามหลักสูตร: ${internship.requiredHours} ชม.

Logbook 14 entries ล่าสุด:
${entriesText || "(ยังไม่มี logbook)"}

วิเคราะห์และเขียนสรุปเป็นภาษาไทยธรรมดา 4-6 ประโยค ใน 3 ส่วน:
1. **ภาพรวม**: ทำงานเป็นยังไง progress เป็นยังไง
2. **จุดเด่น**: สิ่งที่ทำได้ดี
3. **คำแนะนำ**: ควรเข้าไปคุย/ช่วยเหลือเรื่องไหน

ตอบเป็น JSON เท่านั้น:
{
  "overview": "...",
  "strengths": "...",
  "recommendations": "..."
}`;

  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 1500,
    messages: [{ role: "user", content: prompt }],
  });

  const text = res.content[0].type === "text" ? res.content[0].text : "";
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("AI response invalid");
  return JSON.parse(jsonMatch[0]) as {
    overview: string;
    strengths: string;
    recommendations: string;
  };
}
