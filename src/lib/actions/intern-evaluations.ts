"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { internPrisma as prisma } from "@/lib/intern-prisma";
import { actionSession } from "@/lib/auth-guard";
import { EvaluationType } from ".prisma/intern-client";
import { resolveInternUserId } from "@/lib/internship/user-resolver";

const upsertSchema = z.object({
  id: z.string().optional(),
  internshipId: z.string(),
  type: z.nativeEnum(EvaluationType),
  scores: z.record(z.string(), z.number().int().min(1).max(5)),
  passed: z.boolean(),
  strengths: z.string().max(2000).optional().nullable(),
  improvements: z.string().max(2000).optional().nullable(),
  overall: z.string().max(2000).optional().nullable(),
});

export async function upsertEvaluation(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const data = upsertSchema.parse(input);

  const internship = await prisma.internship.findUnique({
    where: { id: data.internshipId },
    select: { id: true, internId: true },
  });
  if (!internship) throw new Error("Internship not found");

  const scoresWithMeta = { ...data.scores, _passed: data.passed };
  const evaluatorId = await resolveInternUserId(session.user.id);

  const evaluation = data.id
    ? await prisma.evaluation.update({
        where: { id: data.id },
        data: {
          type: data.type,
          scores: scoresWithMeta,
          strengths: data.strengths || null,
          improvements: data.improvements || null,
          overall: data.overall || null,
        },
      })
    : await prisma.evaluation.create({
        data: {
          internshipId: data.internshipId,
          type: data.type,
          evaluatorId,
          scores: scoresWithMeta,
          strengths: data.strengths || null,
          improvements: data.improvements || null,
          overall: data.overall || null,
        },
      });

  await prisma.auditLog.create({
    data: {
      userId: evaluatorId,
      action: data.id ? "evaluation.update" : "evaluation.create",
      entity: "evaluation",
      entityId: evaluation.id,
      metadata: { type: data.type, passed: data.passed },
    },
  });

  revalidatePath(`/internship/interns/${internship.internId}`);
  return evaluation;
}

export async function deleteEvaluation(id: string) {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) throw new Error("Forbidden");
  const evaluation = await prisma.evaluation.findUnique({
    where: { id },
    include: { internship: { select: { internId: true } } },
  });
  if (!evaluation) throw new Error("Not found");
  await prisma.evaluation.delete({ where: { id } });
  revalidatePath(`/internship/interns/${evaluation.internship.internId}`);
}
