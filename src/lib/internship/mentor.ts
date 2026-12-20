import { internPrisma } from "@/lib/intern-prisma";

/**
 * Check if the user (by email) is assigned as mentor for any active internship.
 * Returns the list of internshipIds they're mentor for.
 */
export async function getMentorInternshipIds(email: string | null | undefined): Promise<string[]> {
  if (!email) return [];
  const internships = await internPrisma.internship.findMany({
    where: { mentorEmail: email, status: { in: ["ACTIVE", "PENDING"] } },
    select: { id: true },
  });
  return internships.map((i) => i.id);
}

export async function isMentor(email: string | null | undefined): Promise<boolean> {
  const ids = await getMentorInternshipIds(email);
  return ids.length > 0;
}

export async function getMentorPendingLogbookCount(email: string | null | undefined): Promise<number> {
  const ids = await getMentorInternshipIds(email);
  if (ids.length === 0) return 0;
  return internPrisma.logbookEntry.count({
    where: { internshipId: { in: ids }, status: "SUBMITTED" },
  });
}
