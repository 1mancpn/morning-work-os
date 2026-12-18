import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessCrm } from "@/lib/crm-access";

import { HR_EMAILS } from "@/lib/site-config";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;
  const canViewLeaveDetails =
    session.user.role === "CEO" ||
    session.user.role === "ADMIN" ||
    (session.user.email != null && HR_EMAILS.has(session.user.email.toLowerCase()));

  const url = new URL(req.url);
  const fromStr = url.searchParams.get("from");
  const toStr = url.searchParams.get("to");
  if (!fromStr || !toStr) return NextResponse.json({ error: "from/to required" }, { status: 400 });

  const from = new Date(fromStr);
  const to = new Date(toStr);

  const [holidays, leaves, tasks, goals, checkins, user] = await Promise.all([
    prisma.companyHoliday.findMany({
      where: {
        OR: [
          { date: { gte: from, lte: to } },
          { endDate: { gte: from, lte: to } },
        ],
      },
      orderBy: { date: "asc" },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        startDate: { lte: to },
        endDate: { gte: from },
      },
      select: {
        id: true,
        userId: true,
        type: true,
        startDate: true,
        endDate: true,
        halfDay: true,
        emoji: true,
        status: true,
        reason: true,
        user: { select: { name: true, email: true, image: true } },
      },
    }),
    prisma.task.findMany({
      where: {
        assigneeId: userId,
        dueDate: { not: null, gte: from }, // due in/after the window…
        createdAt: { lte: to },            // …and the work-window [created, due] overlaps it
      },
      select: { id: true, title: true, dueDate: true, status: true, priority: true, createdAt: true, startedAt: true, project: { select: { slug: true } } },
      orderBy: { dueDate: "asc" },
    }),
    prisma.goal.findMany({
      where: {
        userId,
        periodEnd: { gte: from, lte: to },
      },
      select: { id: true, title: true, scope: true, status: true, progress: true, periodStart: true, periodEnd: true },
      orderBy: { periodEnd: "asc" },
    }),
    prisma.checkIn.findMany({
      where: { userId, createdAt: { gte: from, lte: to } },
      select: { createdAt: true, type: true, mood: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { birthday: true, startDate: true },
    }),
  ]);

  // Check-ins grouped by date with type
  const byDay = new Map<string, { morning: boolean; evening: boolean; mood: number | null }>();
  for (const c of checkins) {
    const key = c.createdAt.toISOString().slice(0, 10);
    const cur = byDay.get(key) ?? { morning: false, evening: false, mood: null };
    if (c.type === "MORNING") cur.morning = true;
    else if (c.type === "EVENING") cur.evening = true;
    if (c.mood != null) cur.mood = c.mood;
    byDay.set(key, cur);
  }
  const checkinDays = Array.from(byDay.entries()).map(([date, info]) => ({ date, ...info }));

  // Birthday + work anniversary for the year(s) in range
  const personal: { date: string; kind: "birthday" | "anniversary"; years?: number }[] = [];
  if (user?.birthday) {
    for (let y = from.getFullYear(); y <= to.getFullYear(); y++) {
      const d = new Date(user.birthday);
      const occ = new Date(y, d.getMonth(), d.getDate());
      if (occ >= from && occ <= to) {
        personal.push({ date: occ.toISOString().slice(0, 10), kind: "birthday" });
      }
    }
  }
  if (user?.startDate) {
    for (let y = from.getFullYear(); y <= to.getFullYear(); y++) {
      const d = new Date(user.startDate);
      const occ = new Date(y, d.getMonth(), d.getDate());
      if (occ >= from && occ <= to) {
        const years = y - d.getFullYear();
        if (years >= 1) {
          personal.push({ date: occ.toISOString().slice(0, 10), kind: "anniversary", years });
        }
      }
    }
  }

  // Only expose leave reasons to people who manage leaves
  const safeLeaves = canViewLeaveDetails
    ? leaves
    : leaves.map(({ reason: _r, ...rest }) => rest);

  // กิจกรรม CRM ที่มอบหมายให้ฉัน (เฉพาะผู้ที่เข้าถึง CRM ได้) — แสดงเป็น overlay บนปฏิทินหลัก
  const crmRows = canAccessCrm(session.user)
    ? await prisma.crmActivity.findMany({
        where: { assigneeId: userId, dueAt: { gte: from, lte: to } },
        select: { id: true, subject: true, type: true, dueAt: true, done: true, dealId: true, customerId: true },
        orderBy: { dueAt: "asc" },
      })
    : [];
  const crmActivities = crmRows.map((a) => ({
    id: a.id,
    subject: a.subject,
    type: a.type,
    dueAt: a.dueAt!.toISOString(),
    done: a.done,
    dealId: a.dealId,
    customerId: a.customerId,
  }));

  return NextResponse.json({
    holidays,
    leaves: safeLeaves,
    tasks,
    goals,
    checkins: checkinDays,
    personal,
    crmActivities,
    canViewLeaveDetails,
  });
}
