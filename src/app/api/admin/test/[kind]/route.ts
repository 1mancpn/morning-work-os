import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { larkNotify } from "@/lib/integrations/lark";
import { sendMail } from "@/lib/integrations/mail";

export async function POST(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const session = await auth();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { kind } = await params;

  try {
    switch (kind) {
      case "line": {
        if (!process.env.LINE_CHANNEL_ACCESS_TOKEN) throw new Error("LINE token ยังไม่ได้ตั้ง");
        const res = await fetch("https://api.line.me/v2/bot/info", {
          headers: { Authorization: `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}` },
        });
        if (!res.ok) throw new Error(`LINE: ${res.status}`);
        const data = await res.json();
        return NextResponse.json({ message: `✓ LINE Bot: ${data.displayName ?? data.basicId ?? "OK"}` });
      }
      case "gmail": {
        await sendMail({
          to: session.user.email,
          subject: "[Morning] Test email",
          html: "<p>Test email from Morning app — ถ้าได้รับอีเมลนี้แปลว่าตั้งค่า SMTP สำเร็จ ✓</p>",
        });
        return NextResponse.json({ message: `✓ ส่งไป ${session.user.email} แล้ว` });
      }
      case "lark": {
        await larkNotify("🧪 Test ping จาก Morning app");
        return NextResponse.json({ message: "✓ ส่ง Lark notify แล้ว" });
      }
      case "ai": {
        if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY ยังไม่ตั้ง");
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": process.env.ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-haiku-4-5-20251001",
            max_tokens: 20,
            messages: [{ role: "user", content: "ping" }],
          }),
        });
        if (!res.ok) throw new Error(`Anthropic: ${res.status} ${await res.text()}`);
        return NextResponse.json({ message: "✓ Claude API พร้อมใช้งาน" });
      }
      default:
        return NextResponse.json({ error: "Unknown integration" }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
