import { requireActiveUser } from "@/lib/auth-guard";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { BookOpen } from "lucide-react";
import { PageEditorDialog } from "@/components/handbook/page-editor-dialog";

export default async function HandbookIndexPage() {
  const session = await requireActiveUser();
  const root = await prisma.knowledgePage.findFirst({
    where: { archived: false, parentId: null },
    orderBy: { order: "asc" },
  });

  if (root) redirect(`/handbook/${encodeURIComponent(root.slug)}`);

  const isAdmin = ["CEO", "ADMIN"].includes(session.user.role);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card className="border-tint/10 bg-tint/[0.02]">
        <CardContent className="flex flex-col items-center gap-4 p-12 text-center">
          <BookOpen className="size-12 text-muted-foreground" />
          <div>
            <h3 className="text-lg font-semibold">ยังไม่มีเนื้อหาใน Handbook</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {isAdmin ? "สร้างหน้าแรกเพื่อเริ่มเขียนคู่มือบริษัท" : "ติดต่อ admin เพื่อเพิ่มเนื้อหา"}
            </p>
          </div>
          {isAdmin && (
            <PageEditorDialog mode="create" />
          )}
          {isAdmin && (
            <Link href="/admin/company" className="text-xs text-muted-foreground hover:text-muted-foreground">
              → ตั้งค่าบริษัท
            </Link>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
