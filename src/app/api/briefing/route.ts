import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listRecentEmails } from "@/lib/integrations/gmail";
import { generateBriefing } from "@/lib/integrations/ai-briefing";

export const maxDuration = 60;

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;

  const tasks = await prisma.task.findMany({
    where: { assigneeId: userId, status: { notIn: ["DONE", "CANCELLED"] } },
    orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
    take: 30,
  });

  let emails: Awaited<ReturnType<typeof listRecentEmails>> = [];
  let emailError: string | null = null;
  try {
    emails = await listRecentEmails(userId, { maxResults: 15, sinceDays: 2 });
  } catch (e) {
    emailError = e instanceof Error ? e.message : "Gmail error";
  }

  try {
    const briefing = await generateBriefing(tasks, emails);
    return NextResponse.json({ briefing, emailError });
  } catch (e) {
    // ไม่ทำให้ dashboard พัง: ถ้า AI ไม่พร้อม (เช่นยังไม่ตั้ง ANTHROPIC_API_KEY) คืน 200 + briefing=null
    return NextResponse.json({
      briefing: null,
      aiError: e instanceof Error ? e.message : "AI error",
      emailError,
    });
  }
}
