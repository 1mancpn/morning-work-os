import { prisma } from "@/lib/prisma";

async function getGoogleAccessToken(userId: string): Promise<string> {
  const account = await prisma.account.findFirst({ where: { userId, provider: "google" } });
  if (!account) throw new Error("ยังไม่ได้เชื่อม Google");
  const now = Math.floor(Date.now() / 1000);
  if (account.access_token && account.expires_at && account.expires_at > now + 60) {
    return account.access_token;
  }
  if (!account.refresh_token) throw new Error("ไม่มี refresh token — กรุณา sign in ใหม่");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.AUTH_GOOGLE_ID!,
      client_secret: process.env.AUTH_GOOGLE_SECRET!,
      grant_type: "refresh_token",
      refresh_token: account.refresh_token,
    }),
  });
  if (!res.ok) throw new Error(`refresh token: ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  await prisma.account.update({
    where: { id: account.id },
    data: { access_token: data.access_token, expires_at: now + data.expires_in },
  });
  return data.access_token;
}

export type GCalEvent = {
  id: string;
  title: string;
  description?: string;
  start: string; // ISO
  end: string;
  location?: string;
  meetLink?: string;
  attendees?: Array<{ email: string; status?: string }>;
  allDay: boolean;
  htmlLink?: string;
};

export async function listEvents(
  userId: string,
  opts?: { from?: Date; to?: Date; max?: number },
): Promise<GCalEvent[]> {
  const token = await getGoogleAccessToken(userId);
  const from = opts?.from ?? new Date();
  const to = opts?.to ?? new Date(Date.now() + 7 * 86400000);
  const params = new URLSearchParams({
    singleEvents: "true",
    orderBy: "startTime",
    timeMin: from.toISOString(),
    timeMax: to.toISOString(),
    maxResults: String(opts?.max ?? 50),
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error(`gcal list: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
      hangoutLink?: string;
      attendees?: Array<{ email: string; responseStatus?: string }>;
    }>;
  };
  return (data.items ?? []).map((e) => ({
    id: e.id,
    title: e.summary ?? "(ไม่มีหัวข้อ)",
    description: e.description,
    location: e.location,
    htmlLink: e.htmlLink,
    start: e.start?.dateTime ?? (e.start?.date ? `${e.start.date}T00:00:00` : new Date().toISOString()),
    end: e.end?.dateTime ?? (e.end?.date ? `${e.end.date}T23:59:59` : new Date().toISOString()),
    allDay: !!e.start?.date,
    meetLink: e.hangoutLink,
    attendees: e.attendees?.map((a) => ({ email: a.email, status: a.responseStatus })),
  }));
}

export async function createEvent(
  userId: string,
  input: {
    title: string;
    description?: string;
    start: Date;
    end: Date;
    location?: string;
    attendees?: string[];
    allDay?: boolean;
  },
): Promise<GCalEvent> {
  const token = await getGoogleAccessToken(userId);
  const start = input.allDay
    ? { date: input.start.toISOString().slice(0, 10) }
    : { dateTime: input.start.toISOString(), timeZone: "Asia/Bangkok" };
  const end = input.allDay
    ? { date: input.end.toISOString().slice(0, 10) }
    : { dateTime: input.end.toISOString(), timeZone: "Asia/Bangkok" };

  const body = {
    summary: input.title,
    description: input.description,
    location: input.location,
    start,
    end,
    attendees: input.attendees?.filter(Boolean).map((email) => ({ email })) ?? [],
  };
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) throw new Error(`gcal create: ${res.status} ${await res.text()}`);
  const e = (await res.json()) as {
    id: string;
    summary?: string;
    description?: string;
    location?: string;
    htmlLink?: string;
    start?: { dateTime?: string; date?: string };
    end?: { dateTime?: string; date?: string };
  };
  return {
    id: e.id,
    title: e.summary ?? input.title,
    description: e.description,
    location: e.location,
    htmlLink: e.htmlLink,
    start: e.start?.dateTime ?? input.start.toISOString(),
    end: e.end?.dateTime ?? input.end.toISOString(),
    allDay: false,
  };
}

export async function deleteEvent(userId: string, eventId: string): Promise<void> {
  const token = await getGoogleAccessToken(userId);
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=all`,
    { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
  );
  // 410 = already deleted; treat as success
  if (!res.ok && res.status !== 410 && res.status !== 204) {
    throw new Error(`gcal delete: ${res.status} ${await res.text()}`);
  }
}
