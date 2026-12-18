import Anthropic from "@anthropic-ai/sdk";
import type { Task } from "@prisma/client";

let client: Anthropic | null = null;
function getClient() {
  if (client) return client;
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY not set");
  client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

export async function prioritizeTasks(tasks: Task[], userContext?: string) {
  if (tasks.length === 0) return { summary: "ไม่มีงานที่ต้องทำ", ordered: [] as string[] };

  const c = getClient();
  const resp = await c.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 1024,
    system:
      "คุณเป็นผู้ช่วยจัดลำดับงานภาษาไทย ให้คำตอบเป็น JSON เท่านั้น ในรูปแบบ: " +
      '{"summary": "สรุปสั้นๆ 2-3 ประโยค", "ordered": ["taskId1", "taskId2", ...]}',
    messages: [
      {
        role: "user",
        content: `${userContext ?? ""}\n\nจัดลำดับความสำคัญงานต่อไปนี้สำหรับวันนี้:\n${tasks
          .map((t) => `- ${t.id}: ${t.title} (${t.priority}, due: ${t.dueDate ?? "ไม่กำหนด"})`)
          .join("\n")}`,
      },
    ],
  });

  const text = resp.content.find((b) => b.type === "text")?.text ?? "{}";
  try {
    const parsed = JSON.parse(text.replace(/```json\n?|\n?```/g, ""));
    return parsed as { summary: string; ordered: string[] };
  } catch {
    return { summary: text.slice(0, 280), ordered: tasks.map((t) => t.id) };
  }
}

export async function summarizeDay(tasks: Task[], checkinPlan?: string | null) {
  const c = getClient();
  const done = tasks.filter((t) => t.status === "DONE");
  const pending = tasks.filter((t) => t.status !== "DONE" && t.status !== "CANCELLED");

  const resp = await c.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 512,
    system: "สรุปสั้นๆ เป็นภาษาไทย 3-4 ประโยค ใน tone เป็นมิตร",
    messages: [
      {
        role: "user",
        content: `สรุปวันทำงานให้พนักงาน:\nแผนตอนเช้า: ${checkinPlan ?? "ไม่ระบุ"}\nเสร็จ: ${done.map((t) => t.title).join(", ") || "-"}\nค้าง: ${pending.map((t) => t.title).join(", ") || "-"}`,
      },
    ],
  });
  return resp.content.find((b) => b.type === "text")?.text ?? "";
}
