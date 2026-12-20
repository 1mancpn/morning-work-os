import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { DocumentEditor, type EditorDefaults } from "@/components/crm/documents/document-editor";
import { DOC_TYPE_ORDER } from "@/lib/crm/crm-meta";
import type { DocType } from "@prisma/client";

export default async function NewDocumentPage({
  searchParams,
}: {
  searchParams: Promise<{ dealId?: string; customerId?: string; type?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const sp = await searchParams;

  const [customers, deals, users] = await Promise.all([
    prisma.customer.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, legalName: true, taxId: true, branch: true, address: true, phone: true },
    }),
    prisma.deal.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, title: true } }),
    prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const defaults: EditorDefaults = {};
  if (sp.type && (DOC_TYPE_ORDER as string[]).includes(sp.type)) defaults.docType = sp.type as DocType;
  if (sp.dealId) defaults.dealId = sp.dealId;
  if (sp.customerId) {
    defaults.customerId = sp.customerId;
    const c = customers.find((x) => x.id === sp.customerId);
    if (c) {
      defaults.custName = c.legalName || c.name;
      defaults.custTaxId = c.taxId;
      defaults.custBranch = c.branch;
      defaults.custAddress = c.address;
      defaults.custPhone = c.phone;
    }
  }

  return (
    <div>
      <PageHeader title="สร้างเอกสาร" description="ใบเสนอราคา / ใบกำกับภาษี / ใบเสร็จรับเงิน" />
      <DocumentEditor mode="create" defaults={defaults} customers={customers} deals={deals} users={users} />
    </div>
  );
}
