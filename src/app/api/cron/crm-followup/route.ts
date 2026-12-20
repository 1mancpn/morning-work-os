import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { isWorkingDay, filterNotifiableUsers } from "@/lib/notifications/should-notify";
import { startOfDay, endOfDay } from "date-fns";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 120;

// เตือนกิจกรรม CRM ที่ถึงกำหนดวันนี้และยังไม่ทำ → เด้งกระดิ่ง + LINE หาผู้รับผิดชอบ
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  if (!(await isWorkingDay(now))) return NextResponse.json({ skipped: "non-working day" });

  const due = await prisma.crmActivity.findMany({
    where: { done: false, assigneeId: { not: null }, dueAt: { gte: startOfDay(now), lte: endOfDay(now) } },
    select: { id: true, subject: true, type: true, dealId: true, customerId: true, assigneeId: true, assignee: { select: { id: true, name: true, active: true, lineUserId: true } } },
  });
  if (due.length === 0) return NextResponse.json({ due: 0 });

  try {
    await prisma.notification.createMany({
      data: due.map((a) => ({
        userId: a.assigneeId!,
        channel: "IN_APP" as const,
        status: "PENDING" as const,
        subject: "กิจกรรม CRM ถึงกำหนดวันนี้",
        body: a.subject,
        payload: { type: "crm_activity", activityId: a.id, dealId: a.dealId, customerId: a.customerId },
      })),
    });
  } catch {}

  const assignees = due.map((a) => a.assignee).filter((a): a is NonNullable<typeof a> => !!a);
  const uniq = [...new Map(assignees.map((a) => [a.id, a])).values()];
  const notifiable = await filterNotifiableUsers(uniq, now);
  let lineSent = 0;
  for (const u of notifiable) {
    const items = due.filter((a) => a.assigneeId === u.id);
    if (!items.length || !u.lineUserId) continue;
    try {
      await linePush(u.lineUserId, `🔔 กิจกรรม CRM วันนี้ (${items.length})\n\n${items.map((a) => `• ${a.subject}`).join("\n")}\n\n→ ${APP_HOST}/crm/activities`);
      lineSent++;
    } catch (e) {
      console.error("crm-followup line fail", u.id, e);
    }
  }

  return NextResponse.json({ due: due.length, lineSent });
}
