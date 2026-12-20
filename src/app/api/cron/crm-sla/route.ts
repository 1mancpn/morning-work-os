import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { filterNotifiableUsers } from "@/lib/notifications/should-notify";
import { APP_HOST } from "@/lib/site-config";

export const maxDuration = 120;

// สแกนเคสที่เกินกำหนด SLA (first-response หรือ resolution) แล้วยังไม่ตอบ/ยังไม่แก้
// → ตั้ง slaBreached=true + เด้งกระดิ่ง + LINE หาผู้รับผิดชอบ (ครั้งเดียว)
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const breached = await prisma.supportCase.findMany({
    where: {
      slaBreached: false,
      status: { notIn: ["RESOLVED", "CLOSED"] },
      OR: [
        { firstResponseDue: { lt: now }, firstRespondedAt: null },
        { resolutionDue: { lt: now }, resolvedAt: null },
      ],
    },
    select: { id: true, subject: true, assigneeId: true, assignee: { select: { id: true, name: true, active: true, lineUserId: true } } },
  });

  if (breached.length === 0) return NextResponse.json({ breached: 0 });

  await prisma.supportCase.updateMany({ where: { id: { in: breached.map((c) => c.id) } }, data: { slaBreached: true } });

  // กระดิ่ง IN_APP ให้ผู้รับผิดชอบ
  const bell = breached.filter((c) => c.assigneeId);
  if (bell.length) {
    try {
      await prisma.notification.createMany({
        data: bell.map((c) => ({
          userId: c.assigneeId!,
          channel: "IN_APP" as const,
          status: "PENDING" as const,
          subject: "เคสเกินกำหนด SLA",
          body: c.subject,
          payload: { type: "crm_case", caseId: c.id },
        })),
      });
    } catch {}
  }

  // LINE ให้คนที่ active + ผูก LINE + ไม่ลา
  const assignees = breached.map((c) => c.assignee).filter((a): a is NonNullable<typeof a> => !!a);
  const uniq = [...new Map(assignees.map((a) => [a.id, a])).values()];
  const notifiable = await filterNotifiableUsers(uniq, now);
  let lineSent = 0;
  for (const u of notifiable) {
    const cases = breached.filter((c) => c.assigneeId === u.id);
    if (!cases.length || !u.lineUserId) continue;
    try {
      await linePush(u.lineUserId, `⚠️ เคสเกินกำหนด SLA (${cases.length})\n\n${cases.map((c) => `• ${c.subject}`).join("\n")}\n\n→ ${APP_HOST}/crm/support`);
      lineSent++;
    } catch (e) {
      console.error("crm-sla line fail", u.id, e);
    }
  }

  return NextResponse.json({ breached: breached.length, lineSent });
}
