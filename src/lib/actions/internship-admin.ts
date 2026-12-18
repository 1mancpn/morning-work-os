"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { actionSession } from "@/lib/auth-guard";
import { internPrisma } from "@/lib/intern-prisma";

async function requireAdmin() {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) {
    throw new Error("Forbidden");
  }
  return session.user;
}

// ─── Onboarding approvals ────────────────────────────────
export async function approveInternUser(userId: string) {
  const admin = await requireAdmin();
  await internPrisma.user.update({
    where: { id: userId },
    data: {
      status: "APPROVED",
      active: true,
      approvedAt: new Date(),
      approvedBy: admin.email,
    },
  });
  revalidatePath("/internship/approvals");
}

export async function rejectInternUser(userId: string, reason: string) {
  if (!reason.trim()) throw new Error("กรุณาระบุเหตุผล");
  await requireAdmin();
  await internPrisma.user.update({
    where: { id: userId },
    data: { status: "REJECTED", rejectedReason: reason.trim() },
  });
  revalidatePath("/internship/approvals");
}

// ─── Leave approvals ─────────────────────────────────────
export async function approveInternLeave(id: string, note?: string | null) {
  const admin = await requireAdmin();
  await internPrisma.leaveRequest.update({
    where: { id },
    data: {
      status: "APPROVED",
      reviewedBy: admin.email,
      reviewedAt: new Date(),
      reviewNote: note ?? null,
    },
  });
  revalidatePath("/internship/leaves");
}

export async function rejectInternLeave(id: string, reason: string) {
  if (!reason.trim()) throw new Error("กรุณาระบุเหตุผล");
  const admin = await requireAdmin();
  await internPrisma.leaveRequest.update({
    where: { id },
    data: {
      status: "REJECTED",
      reviewedBy: admin.email,
      reviewedAt: new Date(),
      reviewNote: reason.trim(),
    },
  });
  revalidatePath("/internship/leaves");
}

// ─── OrgEvents ───────────────────────────────────────────
const eventSchema = z.object({
  type: z.enum(["ADVISOR_VISIT", "DEADLINE", "MEETING", "ANNOUNCEMENT", "OTHER"]),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  location: z.string().max(200).optional().nullable(),
  startAt: z.string(),
  endAt: z.string().optional().nullable(),
  scope: z.enum(["all", "cohort", "intern"]).default("all"),
  cohortId: z.string().nullable().optional(),
  internId: z.string().nullable().optional(),
  remindLine: z.boolean().default(true),
});

export async function createOrgEvent(input: unknown) {
  const admin = await requireAdmin();
  const data = eventSchema.parse(input);

  // Per-intern event → CalendarEvent (intern-specific)
  if (data.scope === "intern" && data.internId) {
    const intern = await internPrisma.user.findUnique({
      where: { id: data.internId },
      select: { id: true, name: true, lineUserId: true },
    });
    if (!intern) throw new Error("ไม่พบ นศ.");

    const event = await internPrisma.calendarEvent.create({
      data: {
        userId: intern.id,
        title: data.title.trim(),
        description: data.description?.trim() || null,
        location: data.location?.trim() || null,
        start: new Date(data.startAt),
        end: data.endAt ? new Date(data.endAt) : new Date(data.startAt),
        allDay: false,
        color: "#60a5fa",
      },
    });

    if (data.remindLine && intern.lineUserId) {
      try {
        const { linePush } = await import("@/lib/integrations/line");
        const startStr = new Date(data.startAt).toLocaleString("th-TH", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Asia/Bangkok",
        });
        await linePush(
          intern.lineUserId,
          `📅 มีนัดใหม่\n\n${data.title}\n🗓️ ${startStr}${data.location ? `\n📍 ${data.location}` : ""}${data.description ? `\n\n${data.description}` : ""}\n\nจาก ${admin.name ?? "Admin"}`,
        );
      } catch (e) {
        console.error("line notify failed:", e);
      }
    }

    revalidatePath("/internship/events");
    revalidatePath(`/internship/interns/${intern.id}`);
    return event;
  }

  // Else → OrgEvent (all or cohort-wide)
  const event = await internPrisma.orgEvent.create({
    data: {
      type: data.type,
      title: data.title.trim(),
      description: data.description?.trim() || null,
      startAt: new Date(data.startAt),
      endAt: data.endAt ? new Date(data.endAt) : null,
      cohortId: data.scope === "cohort" ? data.cohortId || null : null,
      remindLine: data.remindLine,
      createdById: admin.id,
    },
  });
  revalidatePath("/internship/events");
  return event;
}

export async function deleteOrgEvent(id: string) {
  await requireAdmin();
  await internPrisma.orgEvent.delete({ where: { id } });
  revalidatePath("/internship/events");
}

// ─── Holidays ────────────────────────────────────────────
const holidaySchema = z.object({
  name: z.string().min(1).max(200),
  date: z.string(),
  description: z.string().max(500).optional().nullable(),
  recurring: z.boolean().default(false),
});

export async function createInternHoliday(input: unknown) {
  const admin = await requireAdmin();
  const data = holidaySchema.parse(input);
  const h = await internPrisma.holiday.create({
    data: {
      name: data.name.trim(),
      date: new Date(data.date),
      description: data.description?.trim() || null,
      recurring: data.recurring,
      createdById: admin.id,
    },
  });
  revalidatePath("/internship/holidays");
  return h;
}

export async function deleteInternHoliday(id: string) {
  await requireAdmin();
  await internPrisma.holiday.delete({ where: { id } });
  revalidatePath("/internship/holidays");
}

// ─── Internship mentor/status updates ────────────────────
const mentorSchema = z.object({
  internshipId: z.string(),
  mentorName: z.string().max(120).optional().nullable(),
  mentorEmail: z.string().email().or(z.literal("")).optional().nullable(),
  mentorPhone: z.string().max(30).optional().nullable(),
});

export async function assignInternMentor(input: unknown) {
  await requireAdmin();
  const data = mentorSchema.parse(input);
  await internPrisma.internship.update({
    where: { id: data.internshipId },
    data: {
      mentorName: data.mentorName?.trim() || null,
      mentorEmail: data.mentorEmail?.trim() || null,
      mentorPhone: data.mentorPhone?.trim() || null,
    },
  });
  revalidatePath(`/internship/${data.internshipId}`);
  revalidatePath("/internship");
}
