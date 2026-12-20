import Link from "next/link";
import { Plus } from "lucide-react";
import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { DocumentList, type DocRow } from "@/components/crm/documents/document-list";

export default async function DocumentsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const docs = await prisma.salesDocument.findMany({
    orderBy: [{ createdAt: "desc" }],
    include: { customer: { select: { name: true } } },
  });

  const rows: DocRow[] = docs.map((d) => ({
    id: d.id,
    docType: d.docType,
    status: d.status,
    number: d.number,
    custName: d.custName,
    grandTotal: Number(d.grandTotal),
    issueDate: d.issueDate ? d.issueDate.toISOString() : null,
    createdAt: d.createdAt.toISOString(),
    customerName: d.customer?.name ?? null,
  }));

  return (
    <div>
      <PageHeader
        title="เอกสารการขาย"
        description="ใบเสนอราคา / ใบกำกับภาษี / ใบเสร็จรับเงิน"
        actions={
          <Button asChild size="sm">
            <Link href="/crm/documents/new"><Plus className="size-4" /> สร้างเอกสาร</Link>
          </Button>
        }
      />
      <DocumentList documents={rows} />
    </div>
  );
}
