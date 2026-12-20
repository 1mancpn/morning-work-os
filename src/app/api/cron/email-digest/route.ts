import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/integrations/mail";
import {
  startOfWeek,
  endOfWeek,
  subWeeks,
  startOfDay,
  endOfDay,
  addDays,
  format,
  differenceInDays,
} from "date-fns";
import { th } from "date-fns/locale";
import { APP_URL, INTERN_LINE_EMAIL_DOMAIN } from "@/lib/site-config";

export const maxDuration = 300;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const force = url.searchParams.get("force") === "1";
  const onlyParam = url.searchParams.get("only");
  const onlyEmails = onlyParam
    ? onlyParam.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
    : null;

  const now = new Date();
  const thisWeekStart = startOfWeek(now, { weekStartsOn: 1 });
  const thisWeekEnd = endOfWeek(now, { weekStartsOn: 1 });
  const lastWeekStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
  const lastWeekEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });

  const users = await prisma.user.findMany({
    where: {
      active: true,
      status: "APPROVED",
      email: { not: { contains: `@${INTERN_LINE_EMAIL_DOMAIN}` } },
      ...(onlyEmails ? { email: { in: onlyEmails } } : {}),
    },
    select: { id: true, name: true, email: true, createdAt: true, approvedAt: true },
  });

  const results: Array<{ email: string; sent: boolean; error?: string }> = [];
  for (const u of users) {
    try {
      // Skip users who joined less than 2 days ago (nothing meaningful yet)
      // unless caller passed ?force=1
      const memberSince = u.approvedAt ?? u.createdAt;
      if (!force && differenceInDays(now, memberSince) < 2) {
        results.push({ email: u.email, sent: false, error: "too new" });
        continue;
      }

      const [doneLastWeek, upcomingTasks, overdueTasks, weeklyGoals, checkinsLastWeek] =
        await Promise.all([
          prisma.task.count({
            where: {
              assigneeId: u.id,
              status: "DONE",
              completedAt: { gte: lastWeekStart, lte: lastWeekEnd },
            },
          }),
          prisma.task.findMany({
            where: {
              assigneeId: u.id,
              status: { notIn: ["DONE", "CANCELLED"] },
              dueDate: { gte: startOfDay(now), lte: endOfDay(addDays(now, 7)) },
            },
            orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
            take: 10,
            select: { id: true, title: true, priority: true, dueDate: true },
          }),
          prisma.task.count({
            where: {
              assigneeId: u.id,
              status: { notIn: ["DONE", "CANCELLED"] },
              dueDate: { lt: startOfDay(now) },
            },
          }),
          prisma.goal.findMany({
            where: {
              userId: u.id,
              scope: "WEEKLY",
              periodStart: thisWeekStart,
            },
            select: { title: true, status: true, progress: true },
          }),
          prisma.checkIn.count({
            where: {
              userId: u.id,
              type: "MORNING",
              createdAt: { gte: lastWeekStart, lte: lastWeekEnd },
            },
          }),
        ]);

      // Skip if nothing to report (unless force)
      if (
        !force &&
        doneLastWeek === 0 &&
        upcomingTasks.length === 0 &&
        overdueTasks === 0 &&
        weeklyGoals.length === 0 &&
        checkinsLastWeek === 0
      ) {
        results.push({ email: u.email, sent: false, error: "no data" });
        continue;
      }

      const html = renderDigest({
        name: u.name ?? u.email,
        thisWeekLabel: `${format(thisWeekStart, "d MMM", { locale: th })} - ${format(thisWeekEnd, "d MMM", { locale: th })}`,
        lastWeek: {
          done: doneLastWeek,
          checkins: checkinsLastWeek,
        },
        upcomingTasks: upcomingTasks.map((t) => ({
          title: t.title,
          priority: t.priority,
          due: t.dueDate ? format(t.dueDate, "EEE d MMM", { locale: th }) : "",
        })),
        overdueCount: overdueTasks,
        weeklyGoals: weeklyGoals.map((g) => ({
          title: g.title,
          status: g.status,
          progress: g.progress,
        })),
      });

      await sendMail({
        to: u.email,
        subject: `☀️ สรุปสัปดาห์ · ${format(lastWeekStart, "d MMM", { locale: th })}-${format(lastWeekEnd, "d MMM", { locale: th })}`,
        html,
      });
      results.push({ email: u.email, sent: true });
    } catch (e) {
      results.push({
        email: u.email,
        sent: false,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

  const sentCount = results.filter((r) => r.sent).length;
  return NextResponse.json({ users: users.length, sent: sentCount, results });
}

function renderDigest(data: {
  name: string;
  thisWeekLabel: string;
  lastWeek: { done: number; checkins: number };
  upcomingTasks: Array<{ title: string; priority: string; due: string }>;
  overdueCount: number;
  weeklyGoals: Array<{ title: string; status: string; progress: number }>;
}): string {
  const priColor: Record<string, string> = {
    URGENT: "#ef4444",
    HIGH: "#f59e0b",
    MEDIUM: "#0ea5e9",
    LOW: "#71717a",
  };

  const taskRows = data.upcomingTasks
    .map(
      (t) => `
      <tr>
        <td style="padding:8px 4px;border-bottom:1px solid #27272a;vertical-align:top">
          <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${priColor[t.priority] ?? "#71717a"};margin-right:8px"></span>
          <span style="color:#e4e4e7">${escapeHtml(t.title)}</span>
        </td>
        <td style="padding:8px 4px;border-bottom:1px solid #27272a;color:#a1a1aa;font-size:12px;text-align:right;white-space:nowrap">
          ${escapeHtml(t.due)}
        </td>
      </tr>
    `,
    )
    .join("");

  const goalRows = data.weeklyGoals
    .map(
      (g) => `
      <tr>
        <td style="padding:8px 4px;border-bottom:1px solid #27272a;vertical-align:middle">
          ${g.status === "ACHIEVED" ? "✅" : "🎯"}
          <span style="color:${g.status === "ACHIEVED" ? "#71717a" : "#e4e4e7"};${g.status === "ACHIEVED" ? "text-decoration:line-through" : ""}">${escapeHtml(g.title)}</span>
        </td>
        <td style="padding:8px 4px;border-bottom:1px solid #27272a;color:#a1a1aa;font-size:12px;text-align:right;font-family:monospace">
          ${g.progress}%
        </td>
      </tr>
    `,
    )
    .join("");

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#fafafa">
    <div style="max-width:560px;margin:0 auto;padding:32px 24px">
      <h1 style="font-size:22px;font-weight:600;margin:0 0 4px">☀️ สวัสดี ${escapeHtml(data.name)}</h1>
      <p style="color:#a1a1aa;margin:0 0 24px;font-size:14px">สรุปงานสัปดาห์ที่ผ่านมา + วางแผนสัปดาห์นี้ (${escapeHtml(data.thisWeekLabel)})</p>

      <div style="display:flex;gap:12px;margin-bottom:24px">
        <div style="flex:1;background:#18181b;border:1px solid #27272a;border-radius:8px;padding:12px">
          <div style="color:#71717a;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">งานเสร็จสัปดาห์ก่อน</div>
          <div style="font-size:24px;font-weight:700;color:#10b981;margin-top:4px">${data.lastWeek.done}</div>
        </div>
        <div style="flex:1;background:#18181b;border:1px solid #27272a;border-radius:8px;padding:12px">
          <div style="color:#71717a;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">เช็คอินเช้า</div>
          <div style="font-size:24px;font-weight:700;color:#0ea5e9;margin-top:4px">${data.lastWeek.checkins}/5</div>
        </div>
        ${
          data.overdueCount > 0
            ? `<div style="flex:1;background:#18181b;border:1px solid #7f1d1d;border-radius:8px;padding:12px">
          <div style="color:#fca5a5;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">ค้าง</div>
          <div style="font-size:24px;font-weight:700;color:#ef4444;margin-top:4px">${data.overdueCount}</div>
        </div>`
            : ""
        }
      </div>

      ${
        data.upcomingTasks.length > 0
          ? `
      <h2 style="font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:#a1a1aa;margin:24px 0 8px">📌 งานที่จะถึงใน 7 วัน</h2>
      <table style="width:100%;border-collapse:collapse;background:#18181b;border:1px solid #27272a;border-radius:8px">
        ${taskRows}
      </table>`
          : ""
      }

      ${
        data.weeklyGoals.length > 0
          ? `
      <h2 style="font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:#a1a1aa;margin:24px 0 8px">🎯 เป้าหมายสัปดาห์นี้</h2>
      <table style="width:100%;border-collapse:collapse;background:#18181b;border:1px solid #27272a;border-radius:8px">
        ${goalRows}
      </table>`
          : ""
      }

      <div style="margin-top:32px;text-align:center">
        <a href="${APP_URL}/dashboard" style="display:inline-block;background:#fafafa;color:#0a0a0a;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px">
          เปิด Dashboard →
        </a>
      </div>

      <p style="color:#52525b;font-size:11px;text-align:center;margin-top:32px">
        Morning Standup by Codelabs Tech · ส่งทุกเช้าวันจันทร์
      </p>
    </div>
  </body>
</html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
