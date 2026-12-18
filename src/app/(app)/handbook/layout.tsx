import { prisma } from "@/lib/prisma";
import { requireActiveUser } from "@/lib/auth-guard";
import { HandbookSidebar } from "@/components/handbook/sidebar";

export default async function HandbookLayout({ children }: { children: React.ReactNode }) {
  const session = await requireActiveUser();
  const pages = await prisma.knowledgePage.findMany({
    where: { archived: false },
    orderBy: [{ order: "asc" }, { title: "asc" }],
    select: { id: true, title: true, slug: true, icon: true, parentId: true },
  });

  const isAdmin = ["CEO", "ADMIN"].includes(session.user.role);

  return (
    <div className="flex gap-8">
      {pages.length > 0 && <HandbookSidebar pages={pages} isAdmin={isAdmin} />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
