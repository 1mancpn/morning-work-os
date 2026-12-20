import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { CustomerManager, type CustomerCard } from "@/components/crm/customers/customer-manager";

export default async function CrmCustomersPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const [rows, users] = await Promise.all([
    prisma.customer.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        owner: { select: { id: true, name: true, email: true, image: true } },
        _count: { select: { deals: true, contacts: true, supportCases: true } },
      },
    }),
    prisma.user.findMany({
      where: { active: true, status: "APPROVED" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, image: true },
    }),
  ]);

  const customers: CustomerCard[] = rows.map((c) => ({
    id: c.id,
    name: c.name,
    legalName: c.legalName,
    taxId: c.taxId,
    branch: c.branch,
    address: c.address,
    phone: c.phone,
    email: c.email,
    website: c.website,
    source: c.source,
    note: c.note,
    ownerId: c.ownerId,
    owner: c.owner,
    _count: c._count,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="ลูกค้า"
        description="ฐานข้อมูลลูกค้า ผู้ติดต่อ ดีล และเคสซัพพอร์ตทั้งหมด"
      />
      <CustomerManager customers={customers} users={users} />
    </div>
  );
}
