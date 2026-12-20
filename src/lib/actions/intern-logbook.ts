"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { internPrisma as prisma } from "@/lib/intern-prisma";
import { actionSession } from "@/lib/auth-guard";
import { LogbookStatus } from ".prisma/intern-client";
import { linePush } from "@/lib/integrations/line";
import { resolveInternUserId } from "@/lib/internship/user-resolver";

const reviewSchema = z.object({
  id: z.string(),
  status: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().max(500).optional().nullable(),
});

export async function reviewLogbookEntry(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const data = reviewSchema.parse(input);

  const reviewerId = await resolveInternUserId(session.user.id);

  const entry = await prisma.logbookEntry.update({
    where: { id: data.id },
    data: {
      status: data.status as LogbookStatus,
      reviewerId,
      reviewedAt: new Date(),
      reviewNote: data.note || null,
    },
    include: { internship: { include: { intern: true } } },
  });

  await prisma.auditLog.create({
    data: {
      userId: reviewerId,
      action: `logbook.${data.status.toLowerCase()}`,
      entity: "logbook",
      entityId: entry.id,
    },
  });

  if (entry.internship.intern.lineUserId) {
    try {
      const verb = data.status === "APPROVED" ? "✅ อนุมัติ" : "❌ ขอแก้ไข";
      await linePush(
        entry.internship.intern.lineUserId,
        `${verb} logbook วันที่ ${entry.date.toLocaleDateString("th-TH")}${data.note ? `\nหมายเหตุ: ${data.note}` : ""}`,
      );
    } catch {}
  }

  revalidatePath(`/internship/interns/${entry.internship.internId}`);
  revalidatePath("/internship/logbook");
}
