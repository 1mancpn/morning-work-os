import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { prisma } from "@/lib/prisma";
import { CrmDocPrint, serializePrintDoc } from "@/components/crm/documents/crm-doc-print";
import { DocPrintButton } from "@/components/crm/documents/doc-print-button";
import { A4Frame } from "@/components/crm/documents/a4-frame";

export const dynamic = "force-dynamic";

export default async function PrintDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const { id } = await params;
  const doc = await prisma.salesDocument.findUnique({
    where: { id },
    include: { items: { orderBy: { order: "asc" } } },
  });
  if (!doc) notFound();

  return (
    <div className="min-h-screen bg-white text-black">
      <DocPrintButton />
      <A4Frame>
        <CrmDocPrint doc={serializePrintDoc(doc)} />
      </A4Frame>
    </div>
  );
}
