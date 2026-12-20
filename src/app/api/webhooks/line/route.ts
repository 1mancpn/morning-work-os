import { NextResponse } from "next/server";
import { verifyLineSignature, linePush } from "@/lib/integrations/line";
import { prisma } from "@/lib/prisma";
import { isLineLinkCodeFresh, lineLinkAttemptsExceeded, recordLineLinkFailure } from "@/lib/integrations/line-link";

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("x-line-signature") ?? "";
  if (!verifyLineSignature(body, signature)) {
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  }

  const payload = JSON.parse(body) as { events: LineEvent[] };
  for (const event of payload.events ?? []) {
    await handleEvent(event);
  }
  return NextResponse.json({ ok: true });
}

type LineEvent = {
  type: string;
  source: { userId: string };
  message?: { type: string; text: string };
  replyToken?: string;
};

async function handleEvent(event: LineEvent) {
  if (event.type !== "message" || event.message?.type !== "text") return;
  const raw = event.message.text.trim();
  const text = raw.toLowerCase();
  const lineUserId = event.source.userId;

  // 6-digit code → link account
  if (/^\d{6}$/.test(raw)) {
    if (await lineLinkAttemptsExceeded(lineUserId)) {
      await linePush(lineUserId, "⏳ ลองผิดหลายครั้งเกินไป — กรุณารอ 1 ชั่วโมงแล้วลองใหม่");
      return;
    }
    const pending = await prisma.user.findUnique({ where: { lineLinkCode: raw } });
    if (!pending || !(await isLineLinkCodeFresh(pending.id))) {
      await recordLineLinkFailure(lineUserId, pending ? "expired" : "unknown");
      await linePush(lineUserId, "❌ รหัสไม่ถูกต้อง หรือหมดอายุ — กรุณาขอรหัสใหม่ที่หน้า onboarding");
      return;
    }
    if (pending.lineUserId && pending.lineUserId !== lineUserId) {
      await recordLineLinkFailure(lineUserId, "taken");
      await linePush(lineUserId, "⚠️ รหัสนี้ถูกใช้แล้ว");
      return;
    }
    await prisma.user.update({
      where: { id: pending.id },
      data: { lineUserId, lineLinkedAt: new Date(), lineLinkCode: null },
    });
    await prisma.auditLog.create({
      data: { userId: pending.id, action: "line.linked", entity: "user", entityId: pending.id },
    });
    await linePush(
      lineUserId,
      `✅ เชื่อมบัญชี Morning สำเร็จ\n\nสวัสดี ${pending.name ?? ""}!\nกลับไปที่หน้า onboarding เพื่อส่งคำขออนุมัติได้เลย`,
    );
    return;
  }

  const user = await prisma.user.findUnique({ where: { lineUserId } });
  if (!user) {
    await linePush(
      lineUserId,
      "บัญชีนี้ยังไม่ได้ผูกกับระบบ Morning\n\n→ ส่งรหัส 6 หลักที่ได้จากหน้า onboarding เพื่อผูกบัญชี",
    );
    return;
  }

  if (text === "งานวันนี้" || text === "today" || text === "/today") {
    const tasks = await prisma.task.findMany({
      where: { assigneeId: user.id, status: { in: ["TODO", "IN_PROGRESS"] } },
      orderBy: [{ priority: "desc" }],
      take: 10,
    });
    const msg =
      tasks.length === 0
        ? "🎉 ไม่มีงานค้างแล้ว!"
        : `📋 งานที่ต้องทำ (${tasks.length})\n\n${tasks
            .map((t, i) => `${i + 1}. ${t.title}`)
            .join("\n")}`;
    await linePush(lineUserId, msg);
  } else if (text === "help" || text === "/help") {
    await linePush(lineUserId, "คำสั่ง:\n• งานวันนี้ — ดูงาน\n• ส่งรหัส 6 หลัก — ผูกบัญชี\n• /help — ความช่วยเหลือ");
  }
}
