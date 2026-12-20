import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/integrations/mail";

import { APP_URL, APP_HOST } from "@/lib/site-config";

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

// A clean, easy-to-read HTML email for task notifications.
export function taskEmailHtml(opts: {
  heading: string;   // e.g. "มีงานใหม่" / "การ์ดถูกย้าย"
  title: string;     // task title
  line?: string;     // one-line detail (e.g. "ย้าย → Done")
  actor?: string;    // who did it
  meta?: { label: string; value: string }[]; // optional key/value rows
  url: string;       // task URL
}) {
  const rows = (opts.meta ?? [])
    .map(
      (m) =>
        `<tr><td style="padding:4px 0;color:#71717a;font-size:13px;width:96px;">${esc(m.label)}</td>` +
        `<td style="padding:4px 0;color:#27272a;font-size:13px;font-weight:500;">${esc(m.value)}</td></tr>`,
    )
    .join("");
  return `
  <div style="background:#f4f4f5;padding:24px 12px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e4e4e7;">
      <div style="background:#18181b;padding:14px 24px;">
        <span style="color:#fafafa;font-weight:600;font-size:14px;letter-spacing:.2px;">Morning</span>
        <span style="color:#a1a1aa;font-weight:400;font-size:13px;"> · ระบบงานบริษัท</span>
      </div>
      <div style="padding:24px;">
        <div style="display:inline-block;background:#f4f4f5;color:#52525b;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;margin-bottom:12px;">${esc(opts.heading)}</div>
        <h1 style="margin:0 0 ${opts.line ? "10px" : "16px"};color:#18181b;font-size:18px;line-height:1.4;font-weight:700;">${esc(opts.title)}</h1>
        ${opts.line ? `<p style="margin:0 0 16px;color:#3f3f46;font-size:14px;line-height:1.5;">${esc(opts.line)}</p>` : ""}
        ${rows ? `<table style="margin:0 0 18px;border-collapse:collapse;">${rows}</table>` : ""}
        ${opts.actor ? `<p style="margin:0 0 20px;color:#a1a1aa;font-size:12px;">โดย ${esc(opts.actor)}</p>` : ""}
        <a href="${opts.url}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;padding:11px 22px;border-radius:9px;font-size:14px;font-weight:600;">เปิดงาน &rarr;</a>
      </div>
      <div style="padding:12px 24px;border-top:1px solid #f4f4f5;color:#a1a1aa;font-size:11px;line-height:1.5;">
        คุณได้รับอีเมลนี้เพราะคุณเกี่ยวข้องกับงานนี้ · <a href="${APP_URL}" style="color:#71717a;">${APP_HOST}</a>
      </div>
    </div>
  </div>`;
}

// Email a set of users about a task event (best-effort, skips users without email).
export async function emailTaskWatchers(
  userIds: string[],
  opts: { heading: string; title: string; line?: string; actor?: string; meta?: { label: string; value: string }[]; taskId: string },
) {
  if (userIds.length === 0) return;
  try {
    const users = await prisma.user.findMany({
      where: { id: { in: userIds }, email: { not: "" } },
      select: { email: true },
    });
    const url = `${APP_URL}/tasks/${opts.taskId}`;
    const html = taskEmailHtml({ ...opts, url });
    for (const u of users) {
      if (!u.email) continue;
      try {
        await sendMail({ to: u.email, subject: `${opts.heading} · ${opts.title}`, html });
      } catch {}
    }
  } catch {}
}
