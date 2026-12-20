import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listEvents, createEvent } from "@/lib/integrations/gcal";
import { prisma } from "@/lib/prisma";
import { linePush } from "@/lib/integrations/line";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import { APP_HOST } from "@/lib/site-config";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // demo copy: no Google accounts are linked, so there is no calendar to read
  if (process.env.DEMO_MODE === "1") return NextResponse.json({ events: [] });

  const url = new URL(req.url);
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");
  let from: Date;
  let to: Date;

  if (fromParam && toParam) {
    from = new Date(fromParam);
    to = new Date(toParam);
  } else {
    const days = Math.max(1, Math.min(60, Number(url.searchParams.get("days") ?? "7")));
    from = new Date();
    to = new Date(Date.now() + days * 86400000);
  }

  try {
    const events = await listEvents(session.user.id, { from, to, max: 250 });
    return NextResponse.json({ events });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json()) as {
      title: string;
      description?: string;
      start: string;
      end: string;
      location?: string;
      attendees?: string[];
      emoji?: string;
      allDay?: boolean;
    };
    if (!body.title || !body.start || !body.end) {
      return NextResponse.json({ error: "กรอกข้อมูลให้ครบ" }, { status: 400 });
    }
    const finalTitle = body.emoji ? `${body.emoji} ${body.title}`.trim() : body.title;
    const event = await createEvent(session.user.id, {
      title: finalTitle,
      description: body.description,
      start: new Date(body.start),
      end: new Date(body.end),
      location: body.location,
      attendees: body.attendees,
      allDay: body.allDay,
    });

    // Notify attendees via LINE — fire-and-forget so the response stays fast
    if (body.attendees && body.attendees.length > 0) {
      pushAttendeeNotifications({
        attendees: body.attendees,
        creatorId: session.user.id,
        title: finalTitle,
        start: new Date(body.start),
        location: body.location,
        allDay: body.allDay ?? false,
      }).catch((e) => console.error("calendar attendee notify fail:", e));
    }

    return NextResponse.json({ event });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}

async function pushAttendeeNotifications(args: {
  attendees: string[];
  creatorId: string;
  title: string;
  start: Date;
  location?: string;
  allDay: boolean;
}) {
  const emails = args.attendees.map((e) => e.toLowerCase());
  const users = await prisma.user.findMany({
    where: { email: { in: emails }, lineUserId: { not: null } },
    select: { id: true, lineUserId: true, name: true },
  });
  const creator = await prisma.user.findUnique({
    where: { id: args.creatorId },
    select: { name: true },
  });
  const whenLabel = args.allDay
    ? format(args.start, "EEEE d MMM", { locale: th })
    : format(args.start, "EEEE d MMM HH:mm", { locale: th });
  const lines = [
    `📅 ${creator?.name ?? "ใครบางคน"} เชิญคุณเข้าประชุม`,
    "",
    `📌 ${args.title}`,
    `🕒 ${whenLabel}`,
  ];
  if (args.location) lines.push(`📍 ${args.location}`);
  lines.push("", `→ ${APP_HOST}/calendar`);
  const msg = lines.join("\n");

  await Promise.allSettled(
    users
      .filter((u) => u.id !== args.creatorId && u.lineUserId)
      .map((u) => linePush(u.lineUserId!, msg)),
  );
}
