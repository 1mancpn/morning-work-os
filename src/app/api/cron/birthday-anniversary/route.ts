import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { isWorkingDay, usersOnLeave } from "@/lib/notifications/should-notify";
import { addDays, differenceInYears } from "date-fns";

export const maxDuration = 180;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();
  if (!(await isWorkingDay(now))) {
    return NextResponse.json({ skipped: "non-working day" });
  }
  const in2 = addDays(now, 2);
  const in7 = addDays(now, 7);

  const users = await prisma.user.findMany({
    where: { active: true, status: "APPROVED" },
    select: { id: true, name: true, email: true, birthday: true, startDate: true, lineUserId: true },
  });
  const onLeave = await usersOnLeave(
    users.map((u) => u.id),
    now,
  );

  let sentBirthdayTeam = 0;
  let sentAnniversarySelf = 0;

  // Team birthdays coming in 2 days — notify all team with LINE
  const birthdaySoon = users.filter((u) => {
    if (!u.birthday) return false;
    const b = new Date(u.birthday);
    const occ = new Date(now.getFullYear(), b.getMonth(), b.getDate());
    if (occ < now) occ.setFullYear(now.getFullYear() + 1);
    return (
      occ.getFullYear() === in2.getFullYear() &&
      occ.getMonth() === in2.getMonth() &&
      occ.getDate() === in2.getDate()
    );
  });

  if (birthdaySoon.length > 0) {
    const notifyLines = birthdaySoon.map((u) => `• ${u.name ?? u.email}`);
    const body = `🎂 วันเกิดในอีก 2 วัน\n\n${notifyLines.join("\n")}\n\nเตรียมอวยพร / surprise ได้เลย!`;
    for (const u of users) {
      if (!u.lineUserId) continue;
      if (onLeave.has(u.id)) continue;
      if (birthdaySoon.some((b) => b.id === u.id)) continue; // don't notify the birthday person themselves
      try {
        await linePush(u.lineUserId, body);
        sentBirthdayTeam++;
      } catch {}
    }
  }

  // Work anniversary self reminder 7 days before
  for (const u of users) {
    if (!u.startDate || !u.lineUserId) continue;
    if (onLeave.has(u.id)) continue;
    const s = new Date(u.startDate);
    const occThisYear = new Date(now.getFullYear(), s.getMonth(), s.getDate());
    if (occThisYear < now) occThisYear.setFullYear(now.getFullYear() + 1);
    const match =
      occThisYear.getFullYear() === in7.getFullYear() &&
      occThisYear.getMonth() === in7.getMonth() &&
      occThisYear.getDate() === in7.getDate();
    if (!match) continue;
    const years = differenceInYears(occThisYear, s);
    if (years < 1) continue;
    try {
      await linePush(
        u.lineUserId,
        `🎉 อีก 7 วันคือวันครบรอบการทำงาน ${years} ปีของคุณ!\n\nขอบคุณที่ร่วมงานกับทีมมาตลอด 🙏`,
      );
      sentAnniversarySelf++;
    } catch {}
  }

  return NextResponse.json({
    sentBirthdayTeam,
    sentAnniversarySelf,
    birthdaysIn2Days: birthdaySoon.length,
  });
}
