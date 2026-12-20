import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { sendMail } from "@/lib/integrations/mail";
import { isWorkingDay, usersOnLeave } from "@/lib/notifications/should-notify";
import {
  startOfWeek,
  endOfWeek,
  startOfDay,
  endOfDay,
  addDays,
  addHours,
  subHours,
  format,
} from "date-fns";
import { th } from "date-fns/locale";
import { APP_HOST, APP_URL, INTERN_LINE_EMAIL_DOMAIN } from "@/lib/site-config";

export const maxDuration = 300;

// Container runs in UTC but the business operates on Asia/Bangkok (UTC+7).
// All week/day boundaries below are anchored to BKK so a task completed at
// 03:00 Monday Bangkok (= 20:00 Sunday UTC) still counts as "this week".
const BKK_OFFSET_HOURS = 7;
const toBkk = (d: Date) => addHours(d, BKK_OFFSET_HOURS);
const fromBkk = (d: Date) => subHours(d, BKK_OFFSET_HOURS);
const fmtBkk = (d: Date, pattern: string) =>
  format(toBkk(d), pattern, { locale: th });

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
  if (!force && !(await isWorkingDay(now))) {
    return NextResponse.json({ sent: 0, reason: "non-working day" });
  }

  // Compute Mon–Sun in BKK, then translate the boundaries back to UTC for DB queries.
  const weekStart = fromBkk(startOfWeek(toBkk(now), { weekStartsOn: 1 }));
  const weekEnd = fromBkk(endOfWeek(toBkk(now), { weekStartsOn: 1 }));
  const weekLabel = `${fmtBkk(weekStart, "d MMM")}-${fmtBkk(weekEnd, "d MMM")}`;

  const users = await prisma.user.findMany({
    where: {
      active: true,
      status: "APPROVED",
      email: { not: { contains: `@${INTERN_LINE_EMAIL_DOMAIN}` } },
      ...(onlyEmails ? { email: { in: onlyEmails } } : {}),
    },
    select: { id: true, name: true, email: true, lineUserId: true },
  });

  const onLeave = force ? new Set<string>() : await usersOnLeave(users.map((u) => u.id), now);

  const results: Array<{
    email: string;
    line: boolean;
    mail: boolean;
    inApp: boolean;
    skipped?: string;
    error?: string;
  }> = [];

  for (const u of users) {
    if (onLeave.has(u.id)) {
      results.push({ email: u.email, line: false, mail: false, inApp: false, skipped: "on leave" });
      continue;
    }

    try {
      const [doneThisWeek, openTasks, overdueCount, weeklyGoals, checkinsThisWeek] =
        await Promise.all([
          prisma.task.findMany({
            where: {
              assigneeId: u.id,
              status: "DONE",
              completedAt: { gte: weekStart, lte: weekEnd },
            },
            orderBy: { completedAt: "desc" },
            take: 10,
            select: { title: true, priority: true, completedAt: true },
          }),
          prisma.task.findMany({
            where: {
              assigneeId: u.id,
              status: { notIn: ["DONE", "CANCELLED"] },
              OR: [
                { dueDate: null },
                {
                  dueDate: {
                    gte: fromBkk(startOfDay(toBkk(now))),
                    lte: fromBkk(endOfDay(toBkk(addDays(now, 7)))),
                  },
                },
              ],
            },
            orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
            take: 8,
            select: { title: true, priority: true, dueDate: true },
          }),
          prisma.task.count({
            where: {
              assigneeId: u.id,
              status: { notIn: ["DONE", "CANCELLED"] },
              dueDate: { lt: fromBkk(startOfDay(toBkk(now))) },
            },
          }),
          prisma.goal.findMany({
            where: {
              userId: u.id,
              scope: "WEEKLY",
              periodStart: { lte: weekEnd },
              periodEnd: { gte: weekStart },
            },
            select: { title: true, status: true, progress: true },
          }),
          prisma.checkIn.count({
            where: {
              userId: u.id,
              type: "MORNING",
              createdAt: { gte: weekStart, lte: weekEnd },
            },
          }),
        ]);

      const doneCount = doneThisWeek.length;
      const goalAvg = weeklyGoals.length
        ? Math.round(weeklyGoals.reduce((a, g) => a + g.progress, 0) / weeklyGoals.length)
        : null;

      if (
        !force &&
        doneCount === 0 &&
        openTasks.length === 0 &&
        overdueCount === 0 &&
        weeklyGoals.length === 0 &&
        checkinsThisWeek === 0
      ) {
        results.push({ email: u.email, line: false, mail: false, inApp: false, skipped: "no data" });
        continue;
      }

      const summary = {
        name: u.name ?? u.email,
        weekLabel,
        doneCount,
        doneTitles: doneThisWeek.map((t) => t.title),
        openTasks: openTasks.map((t) => ({
          title: t.title,
          priority: t.priority,
          due: t.dueDate ? fmtBkk(t.dueDate, "EEE d MMM") : "",
        })),
        overdueCount,
        weeklyGoals: weeklyGoals.map((g) => ({
          title: g.title,
          status: g.status,
          progress: g.progress,
        })),
        goalAvg,
        checkinsThisWeek,
      };

      const lineText = renderLine(summary);
      const emailHtml = renderEmail(summary);
      const subject = `📋 Weekly Report · ${weekLabel}`;

      let line = false;
      let mail = false;
      let inApp = false;

      if (u.lineUserId) {
        try {
          await linePush(u.lineUserId, lineText);
          line = true;
        } catch (e) {
          console.error("notify-weekly-report line fail:", u.id, e);
        }
      }

      try {
        await sendMail({ to: u.email, subject, html: emailHtml });
        mail = true;
      } catch (e) {
        console.error("notify-weekly-report mail fail:", u.id, e);
      }

      try {
        await prisma.notification.create({
          data: {
            userId: u.id,
            channel: "IN_APP",
            status: "SENT",
            subject,
            body: lineText,
            sentAt: new Date(),
          },
        });
        inApp = true;
      } catch (e) {
        console.error("notify-weekly-report in-app fail:", u.id, e);
      }

      results.push({ email: u.email, line, mail, inApp });
    } catch (e) {
      results.push({
        email: u.email,
        line: false,
        mail: false,
        inApp: false,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

  const sent = results.filter((r) => r.line || r.mail || r.inApp).length;
  return NextResponse.json({ users: users.length, sent, results });
}

type Summary = {
  name: string;
  weekLabel: string;
  doneCount: number;
  doneTitles: string[];
  openTasks: Array<{ title: string; priority: string; due: string }>;
  overdueCount: number;
  weeklyGoals: Array<{ title: string; status: string; progress: number }>;
  goalAvg: number | null;
  checkinsThisWeek: number;
};

function renderLine(s: Summary): string {
  const lines: string[] = [
    `📋 Weekly Report · ${s.weekLabel}`,
    `สวัสดี ${s.name}`,
    "",
    `✅ งานเสร็จ ${s.doneCount} · 📥 เช็คอิน ${s.checkinsThisWeek}/5${s.overdueCount ? ` · ⚠️ ค้าง ${s.overdueCount}` : ""}`,
  ];
  if (s.goalAvg !== null) {
    lines.push(`🎯 เป้าสัปดาห์ เฉลี่ย ${s.goalAvg}%`);
  }
  if (s.doneTitles.length > 0) {
    lines.push("", "งานที่เสร็จ:");
    for (const t of s.doneTitles.slice(0, 5)) lines.push(`  ✓ ${t}`);
    if (s.doneTitles.length > 5) lines.push(`  +${s.doneTitles.length - 5} อื่นๆ`);
  }
  if (s.openTasks.length > 0) {
    lines.push("", "งานค้าง/กำลังจะถึง:");
    for (const t of s.openTasks.slice(0, 5)) {
      lines.push(`  • ${t.title}${t.due ? ` (${t.due})` : ""}`);
    }
  }
  lines.push("", `→ ${APP_HOST}/dashboard`);
  return lines.join("\n");
}

function renderEmail(s: Summary): string {
  const priColor: Record<string, string> = {
    URGENT: "#ef4444",
    HIGH: "#f59e0b",
    MEDIUM: "#0ea5e9",
    LOW: "#71717a",
  };

  const doneRows = s.doneTitles
    .map(
      (t) => `
      <tr>
        <td style="padding:8px 4px;border-bottom:1px solid #27272a;color:#a1a1aa">
          <span style="color:#10b981;margin-right:8px">✓</span>${escapeHtml(t)}
        </td>
      </tr>`,
    )
    .join("");

  const openRows = s.openTasks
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
      </tr>`,
    )
    .join("");

  const goalRows = s.weeklyGoals
    .map(
      (g) => `
      <tr>
        <td style="padding:8px 4px;border-bottom:1px solid #27272a">
          ${g.status === "ACHIEVED" ? "✅" : "🎯"}
          <span style="color:${g.status === "ACHIEVED" ? "#71717a" : "#e4e4e7"};${g.status === "ACHIEVED" ? "text-decoration:line-through" : ""}">${escapeHtml(g.title)}</span>
        </td>
        <td style="padding:8px 4px;border-bottom:1px solid #27272a;color:#a1a1aa;font-size:12px;text-align:right;font-family:monospace">
          ${g.progress}%
        </td>
      </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#fafafa">
    <div style="max-width:560px;margin:0 auto;padding:32px 24px">
      <h1 style="font-size:22px;font-weight:600;margin:0 0 4px">📋 Weekly Report</h1>
      <p style="color:#a1a1aa;margin:0 0 24px;font-size:14px">${escapeHtml(s.name)} · ${escapeHtml(s.weekLabel)}</p>

      <div style="display:flex;gap:12px;margin-bottom:24px">
        <div style="flex:1;background:#18181b;border:1px solid #27272a;border-radius:8px;padding:12px">
          <div style="color:#71717a;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">งานเสร็จ</div>
          <div style="font-size:24px;font-weight:700;color:#10b981;margin-top:4px">${s.doneCount}</div>
        </div>
        <div style="flex:1;background:#18181b;border:1px solid #27272a;border-radius:8px;padding:12px">
          <div style="color:#71717a;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">เช็คอินเช้า</div>
          <div style="font-size:24px;font-weight:700;color:#0ea5e9;margin-top:4px">${s.checkinsThisWeek}/5</div>
        </div>
        ${
          s.overdueCount > 0
            ? `<div style="flex:1;background:#18181b;border:1px solid #7f1d1d;border-radius:8px;padding:12px">
          <div style="color:#fca5a5;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">ค้าง</div>
          <div style="font-size:24px;font-weight:700;color:#ef4444;margin-top:4px">${s.overdueCount}</div>
        </div>`
            : ""
        }
        ${
          s.goalAvg !== null
            ? `<div style="flex:1;background:#18181b;border:1px solid #27272a;border-radius:8px;padding:12px">
          <div style="color:#71717a;font-size:11px;text-transform:uppercase;letter-spacing:0.5px">เป้าเฉลี่ย</div>
          <div style="font-size:24px;font-weight:700;color:#a78bfa;margin-top:4px">${s.goalAvg}%</div>
        </div>`
            : ""
        }
      </div>

      ${
        doneRows
          ? `<h2 style="font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:#a1a1aa;margin:24px 0 8px">✅ งานที่เสร็จสัปดาห์นี้</h2>
      <table style="width:100%;border-collapse:collapse;background:#18181b;border:1px solid #27272a;border-radius:8px">${doneRows}</table>`
          : ""
      }

      ${
        openRows
          ? `<h2 style="font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:#a1a1aa;margin:24px 0 8px">📌 งานค้าง / กำลังจะถึง</h2>
      <table style="width:100%;border-collapse:collapse;background:#18181b;border:1px solid #27272a;border-radius:8px">${openRows}</table>`
          : ""
      }

      ${
        goalRows
          ? `<h2 style="font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:#a1a1aa;margin:24px 0 8px">🎯 เป้าหมายสัปดาห์</h2>
      <table style="width:100%;border-collapse:collapse;background:#18181b;border:1px solid #27272a;border-radius:8px">${goalRows}</table>`
          : ""
      }

      <div style="margin-top:32px;text-align:center">
        <a href="${APP_URL}/dashboard" style="display:inline-block;background:#fafafa;color:#0a0a0a;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px">
          เปิด Dashboard →
        </a>
      </div>

      <p style="color:#52525b;font-size:11px;text-align:center;margin-top:32px">
        Morning by Codelabs Tech · ส่งทุกศุกร์เย็น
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
