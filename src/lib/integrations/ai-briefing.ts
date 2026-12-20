import Anthropic from "@anthropic-ai/sdk";
import type { Task } from "@prisma/client";
import type { GmailMessage } from "@/lib/integrations/gmail";

let client: Anthropic | null = null;
function getClient() {
  if (client) return client;
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY not set");
  client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

export type Briefing = {
  summary: string;
  today: string[];
  tomorrow: string[];
  thisWeek: string[];
  nextWeek: string[];
  prepare: string[];
  importantEmails: Array<{ subject: string; from: string; why: string; urgency: "HIGH" | "MEDIUM" | "LOW" }>;
};

const SYSTEM = `คุณเป็นผู้ช่วยสรุปงานประจำวันเป็นภาษาไทย วิเคราะห์งานและอีเมลของพนักงาน
ตอบกลับเป็น JSON เท่านั้น ตามโครงสร้าง:
{
  "summary": "สรุปภาพรวม 2-3 ประโยค",
  "today": ["สิ่งที่ต้องทำวันนี้", "..."],
  "tomorrow": ["สิ่งที่ต้องทำพรุ่งนี้"],
  "thisWeek": ["สิ่งที่ต้องทำสัปดาห์นี้"],
  "nextWeek": ["สิ่งที่ต้องเตรียมสัปดาห์หน้า"],
  "prepare": ["สิ่งที่ต้องเตรียม เช่น อ่านเอกสาร นัดประชุม"],
  "importantEmails": [
    {"subject": "...", "from": "...", "why": "เหตุผลที่สำคัญ", "urgency": "HIGH|MEDIUM|LOW"}
  ]
}
- กรองเฉพาะอีเมลที่มีค่า (มี action/deadline/ข้อมูลสำคัญ) ข้ามจดหมายข่าว/โปรโมชัน
- list แต่ละช่องไม่เกิน 5 ข้อ เขียนเป็นประโยคสั้นๆ
- ถ้าว่างให้คืน [] อย่าใส่ "-"`;

export async function generateBriefing(tasks: Task[], emails: GmailMessage[]): Promise<Briefing> {
  const c = getClient();
  const now = new Date();

  const prompt = `วันที่ ${now.toLocaleDateString("th-TH", { dateStyle: "full" })}

=== งาน (${tasks.length}) ===
${tasks.map((t) => `- [${t.status}][${t.priority}] ${t.title}${t.dueDate ? ` (due: ${t.dueDate.toISOString().slice(0, 10)})` : ""}`).join("\n") || "(ไม่มี)"}

=== อีเมลล่าสุด (${emails.length}) ===
${emails.map((e) => `- [${e.unread ? "UNREAD" : "READ"}] ${e.from}\n  Subject: ${e.subject}\n  Preview: ${e.snippet.slice(0, 200)}`).join("\n\n") || "(ไม่มี)"}

วิเคราะห์และสรุปตามโครงสร้าง JSON ที่กำหนด`;

  const resp = await c.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 2048,
    system: SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });

  const text = resp.content.find((b) => b.type === "text")?.text ?? "{}";
  try {
    const cleaned = text.replace(/```json\n?|\n?```/g, "").trim();
    return JSON.parse(cleaned) as Briefing;
  } catch {
    return {
      summary: "ไม่สามารถสรุปได้ในขณะนี้",
      today: [],
      tomorrow: [],
      thisWeek: [],
      nextWeek: [],
      prepare: [],
      importantEmails: [],
    };
  }
}
