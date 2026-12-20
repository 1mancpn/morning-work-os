import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Building2, Hash, GitBranch, MapPin, Phone, Mail, Globe, UserRound,
  Briefcase, FileText, LifeBuoy, Activity, StickyNote,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/common/status-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { ContactSection, type Contact } from "@/components/crm/customers/contact-section";
import { CustomerDetailActions } from "@/components/crm/customers/customer-detail-actions";
import type { CustomerInput } from "@/components/crm/customers/customer-dialog";
import {
  sourceLabel, sourceDot, activityLabel, ACTIVITY_DOT,
  DEAL_OUTCOME_META, DOC_TYPE_META, DOC_STATUS_META, SUPPORT_STATUS_META, SUPPORT_PRIORITY_META,
} from "@/lib/crm/crm-meta";
import { formatThaiDateShort, cn } from "@/lib/utils";
import { formatTHB } from "@/lib/crm/money";

export default async function CrmCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const { id } = await params;

  const [customer, userRows] = await Promise.all([
    prisma.customer.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, name: true, email: true, image: true } },
        contacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
        deals: { include: { stage: true }, orderBy: { updatedAt: "desc" } },
        activities: { orderBy: { createdAt: "desc" }, take: 20 },
        documents: { orderBy: { createdAt: "desc" } },
        supportCases: { orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.user.findMany({
      where: { active: true, status: "APPROVED" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, image: true },
    }),
  ]);

  if (!customer) notFound();

  const initial: CustomerInput = {
    id: customer.id,
    name: customer.name,
    legalName: customer.legalName,
    taxId: customer.taxId,
    branch: customer.branch,
    address: customer.address,
    phone: customer.phone,
    email: customer.email,
    website: customer.website,
    source: customer.source,
    note: customer.note,
    ownerId: customer.ownerId,
  };

  const contacts: Contact[] = customer.contacts.map((c) => ({
    id: c.id,
    name: c.name,
    title: c.title,
    phone: c.phone,
    email: c.email,
    lineId: c.lineId,
    isPrimary: c.isPrimary,
    note: c.note,
  }));

  const deals = customer.deals.map((d) => ({
    id: d.id,
    title: d.title,
    stageLabel: d.stage.label,
    amount: Number(d.amount),
    currency: d.currency,
    outcome: d.outcome,
  }));

  const documents = customer.documents.map((d) => ({
    id: d.id,
    number: d.number,
    docType: d.docType,
    status: d.status,
    grandTotal: Number(d.grandTotal),
  }));

  const supportCases = customer.supportCases.map((s) => ({
    id: s.id,
    number: s.number,
    subject: s.subject,
    status: s.status,
    priority: s.priority,
  }));

  const activities = customer.activities.map((a) => ({
    id: a.id,
    type: a.type,
    subject: a.subject,
    body: a.body,
    createdAt: a.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <Link href="/crm/customers" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground">
        <ArrowLeft className="size-3.5" /> กลับไปหน้าลูกค้า
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">{customer.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-tint/10 bg-tint/5 px-2 py-0.5">
              <span className={cn("size-1.5 rounded-full", sourceDot(customer.source))} /> {sourceLabel(customer.source)}
            </span>
            {customer.owner && (
              <span className="inline-flex items-center gap-1.5">
                <UserAvatar user={customer.owner} className="size-4" /> {customer.owner.name ?? customer.owner.email}
              </span>
            )}
          </div>
        </div>
        <CustomerDetailActions customer={initial} users={userRows} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ข้อมูลลูกค้า */}
        <SectionCard title="ข้อมูลลูกค้า" icon={<Building2 className="size-4 text-muted-foreground" />}>
          <div className="grid gap-3 sm:grid-cols-2">
            {customer.legalName && <Field icon={<Building2 className="size-3.5" />} label="ชื่อจดทะเบียน">{customer.legalName}</Field>}
            {customer.taxId && <Field icon={<Hash className="size-3.5" />} label="เลขผู้เสียภาษี">{customer.taxId}</Field>}
            {customer.branch && <Field icon={<GitBranch className="size-3.5" />} label="สาขา">{customer.branch}</Field>}
            {customer.phone && <Field icon={<Phone className="size-3.5" />} label="โทรศัพท์">{customer.phone}</Field>}
            {customer.email && <Field icon={<Mail className="size-3.5" />} label="อีเมล">{customer.email}</Field>}
            {customer.website && (
              <Field icon={<Globe className="size-3.5" />} label="เว็บไซต์">
                <a href={customer.website} target="_blank" rel="noreferrer" className="text-sky-600 hover:underline dark:text-sky-300">{customer.website}</a>
              </Field>
            )}
            {customer.address && <div className="sm:col-span-2"><Field icon={<MapPin className="size-3.5" />} label="ที่อยู่ออกใบกำกับภาษี"><span className="whitespace-pre-line">{customer.address}</span></Field></div>}
            {customer.note && <div className="sm:col-span-2"><Field icon={<StickyNote className="size-3.5" />} label="โน้ต"><span className="whitespace-pre-line text-muted-foreground">{customer.note}</span></Field></div>}
          </div>
        </SectionCard>

        {/* ผู้ติดต่อ */}
        <SectionCard title="ผู้ติดต่อ" icon={<UserRound className="size-4 text-muted-foreground" />}>
          <ContactSection customerId={customer.id} contacts={contacts} />
        </SectionCard>

        {/* ดีล */}
        <SectionCard title="ดีล" icon={<Briefcase className="size-4 text-muted-foreground" />} count={deals.length}>
          {deals.length === 0 ? (
            <p className="text-xs text-muted-foreground">ยังไม่มีดีล</p>
          ) : (
            <div className="space-y-2">
              {deals.map((d) => (
                <Link key={d.id} href={`/crm/deals/${d.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-3 transition hover:bg-tint/5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{d.title}</div>
                    <div className="text-[11px] text-muted-foreground">{d.stageLabel}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{formatTHB(d.amount)}</span>
                    <StatusBadge meta={DEAL_OUTCOME_META[d.outcome]} className="text-[10px]" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>

        {/* เอกสาร */}
        <SectionCard title="เอกสาร" icon={<FileText className="size-4 text-muted-foreground" />} count={documents.length}>
          {documents.length === 0 ? (
            <p className="text-xs text-muted-foreground">ยังไม่มีเอกสาร</p>
          ) : (
            <div className="space-y-2">
              {documents.map((d) => (
                <Link key={d.id} href={`/crm/documents/${d.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-3 transition hover:bg-tint/5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{d.number ?? "(ร่าง ยังไม่ออกเลข)"}</div>
                    <div className="text-[11px] text-muted-foreground">{DOC_TYPE_META[d.docType].short}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{formatTHB(d.grandTotal)}</span>
                    <StatusBadge meta={DOC_STATUS_META[d.status]} className="text-[10px]" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>

        {/* กิจกรรมล่าสุด */}
        <SectionCard title="กิจกรรมล่าสุด" icon={<Activity className="size-4 text-muted-foreground" />} count={activities.length}>
          {activities.length === 0 ? (
            <p className="text-xs text-muted-foreground">ยังไม่มีกิจกรรม</p>
          ) : (
            <ul className="space-y-2.5">
              {activities.map((a) => (
                <li key={a.id} className="flex items-start gap-2.5">
                  <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", ACTIVITY_DOT[a.type] ?? "bg-zinc-400")} />
                  <div className="min-w-0">
                    <div className="text-sm text-foreground">
                      <span className="text-[11px] text-muted-foreground">{activityLabel(a.type)} · </span>
                      {a.subject}
                    </div>
                    {a.body && <p className="line-clamp-2 text-[11px] text-muted-foreground">{a.body}</p>}
                    <div className="text-[10px] text-muted-foreground/70">{formatThaiDateShort(a.createdAt)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* เคสซัพพอร์ต */}
        <SectionCard title="เคสซัพพอร์ต" icon={<LifeBuoy className="size-4 text-muted-foreground" />} count={supportCases.length}>
          {supportCases.length === 0 ? (
            <p className="text-xs text-muted-foreground">ยังไม่มีเคส</p>
          ) : (
            <div className="space-y-2">
              {supportCases.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{s.subject}</div>
                    {s.number && <div className="text-[11px] text-muted-foreground">{s.number}</div>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge meta={SUPPORT_PRIORITY_META[s.priority]} className="text-[10px]" />
                    <StatusBadge meta={SUPPORT_STATUS_META[s.status]} className="text-[10px]" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

// Small layout pieces, kept outside the page so React doesn't recreate them on each render.
function Field({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <div className="text-[11px] text-muted-foreground">{label}</div>
        <div className="text-sm text-foreground break-words">{children}</div>
      </div>
    </div>
  );
}

function SectionCard({ title, icon, count, children }: { title: string; icon: React.ReactNode; count?: number; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-tint/10 bg-card/60 p-4">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
        {icon} {title}{typeof count === "number" && <span className="text-xs font-normal text-muted-foreground">({count})</span>}
      </h2>
      {children}
    </section>
  );
}
