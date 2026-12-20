import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isMentor } from "@/lib/internship/mentor";

export default async function MentorLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  // Allow CEO/ADMIN through (for testing / oversight)
  if (["CEO", "ADMIN"].includes(session.user.role)) return <>{children}</>;

  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true } });
  const mentor = await isMentor(me?.email);
  if (!mentor) redirect("/dashboard");

  return <>{children}</>;
}
