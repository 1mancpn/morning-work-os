import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/integrations/mail";
import { startOfDay } from "date-fns";
import { APP_URL } from "@/lib/site-config";

export const maxDuration = 60;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const ceos = await prisma.user.findMany({ where: { role: "CEO", active: true } });
  if (ceos.length === 0) return NextResponse.json({ sent: 0, reason: "no CEO" });

  const todayStart = startOfDay(new Date());
  const [totalUsers, activeUsers, tasksDone, tasksNew, checkins, overdue] = await Promise.all([
    prisma.user.count({ where: { active: true } }),
    prisma.user.count({
      where: { active: true, checkIns: { some: { createdAt: { gte: todayStart } } } },
    }),
    prisma.task.count({ where: { completedAt: { gte: todayStart } } }),
    prisma.task.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.checkIn.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.task.count({
      where: { status: { notIn: ["DONE", "CANCELLED"] }, dueDate: { lt: new Date() } },
    }),
  ]);

  const html = `
  <div style="font-family:Inter,system-ui,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#0a0a0a;color:#fafafa;border-radius:12px">
    <h1 style="font-size:24px;font-weight:600;margin:0 0 8px">📊 สรุปประจำวัน</h1>
    <p style="color:#71717a;margin:0 0 24px">${new Date().toLocaleDateString("th-TH", { dateStyle: "full" })}</p>
    <table style="width:100%;border-collapse:collapse">
      <tr><td style="padding:12px 0;border-bottom:1px solid #27272a">พนักงานเช็คอิน</td><td style="text-align:right;font-weight:600">${activeUsers}/${totalUsers}</td></tr>
      <tr><td style="padding:12px 0;border-bottom:1px solid #27272a">เช็คอินวันนี้</td><td style="text-align:right;font-weight:600">${checkins}</td></tr>
      <tr><td style="padding:12px 0;border-bottom:1px solid #27272a">งานใหม่</td><td style="text-align:right;font-weight:600">${tasksNew}</td></tr>
      <tr><td style="padding:12px 0;border-bottom:1px solid #27272a">งานเสร็จ</td><td style="text-align:right;font-weight:600;color:#4ade80">${tasksDone}</td></tr>
      <tr><td style="padding:12px 0">งานเกินกำหนด</td><td style="text-align:right;font-weight:600;color:#f87171">${overdue}</td></tr>
    </table>
    <div style="margin-top:24px"><a href="${APP_URL}/ceo" style="color:#fafafa;text-decoration:underline">ดู dashboard →</a></div>
  </div>`;

  let sent = 0;
  for (const ceo of ceos) {
    try {
      await sendMail({
        to: ceo.email,
        subject: `📊 Morning · สรุปประจำวัน ${new Date().toLocaleDateString("th-TH")}`,
        html,
      });
      sent++;
    } catch (e) {
      console.error("evening-summary fail:", e);
    }
  }

  return NextResponse.json({ sent });
}
