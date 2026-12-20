import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileText, CalendarClock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { EmptyState } from "@/components/common/empty-state";
import { DealDetailActions } from "@/components/crm/deals/deal-detail-actions";
import { DEAL_OUTCOME_META, DOC_TYPE_META, DOC_STATUS_META, activityLabel, lostReasonLabel, sourceLabel } from "@/lib/crm/crm-meta";
import { colorDot } from "@/lib/crm/colors";
import { formatTHB } from "@/lib/crm/money";
import { formatThaiDateShort } from "@/lib/utils";

export default async function DealDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const { id } = await params;

  const [d, stageRows, customerRows, userRows] = await Promise.all([
    prisma.deal.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true, email: true, image: true } },
        stage: { select: { id: true, label: true, color: true, order: true } },
        activities: { orderBy: { createdAt: "desc" } },
        documents: { orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.pipelineStage.findMany({ where: { isActive: true }, orderBy: { order: "asc" } }),
    prisma.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } }),
  ]);

  if (!d) notFound();

  const deal = {
    id: d.id,
    title: d.title,
    customerId: d.customerId,
    customer: d.customer,
    stageId: d.stageId,
    stage: d.stage,
    amount: Number(d.amount),
    probability: d.probability,
    expectedClose: d.expectedClose ? d.expectedClose.toISOString() : null,
    outcome: d.outcome,
    lostReason: d.lostReason,
    source: d.source,
    note: d.note,
    ownerId: d.ownerId,
    owner: d.owner,
  };
  const stages = stageRows.map((s) => ({ id: s.id, label: s.label, color: s.color, order: s.order, probability: s.probability }));

  return (
    <div className="space-y-6">
      <Link href="/crm/deals" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> กลับไปหน้าดีล
      </Link>

      <PageHeader
        title={deal.title}
        description={deal.customer.name}
        actions={<StatusBadge meta={DEAL_OUTCOME_META[deal.outcome]} />}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-3">
            <InfoCard label="มูลค่า" value={formatTHB(deal.amount)} />
            <InfoCard label="โอกาสปิด" value={`${deal.probability}%`} />
            <InfoCard
              label="สเตจปัจจุบัน"
              value={
                <span className="inline-flex items-center gap-1.5">
                  <span className={`size-2 rounded-full ${colorDot(deal.stage.color)}`} />
                  {deal.stage.label}
                </span>
              }
            />
          </div>

          <div className="rounded-xl border border-tint/10 bg-card/60 p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">รายละเอียด</h2>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <Row label="ลูกค้า"><Link href={`/crm/customers/${deal.customerId}`} className="text-foreground hover:underline">{deal.customer.name}</Link></Row>
              <Row label="ช่องทางที่มา">{sourceLabel(deal.source)}</Row>
              <Row label="ผู้รับผิดชอบ">{deal.owner ? <span className="inline-flex items-center gap-1.5"><UserAvatar user={deal.owner} /> {deal.owner.name ?? deal.owner.email}</span> : "—"}</Row>
              <Row label="คาดว่าจะปิด">{deal.expectedClose ? <span className="inline-flex items-center gap-1.5"><CalendarClock className="size-3.5 text-muted-foreground" /> {formatThaiDateShort(deal.expectedClose)}</span> : "—"}</Row>
              {deal.outcome === "LOST" && deal.lostReason && <Row label="เหตุผลที่ไม่สำเร็จ">{lostReasonLabel(deal.lostReason)}</Row>}
            </dl>
            {deal.note && <p className="mt-3 whitespace-pre-wrap border-t border-tint/10 pt-3 text-sm text-muted-foreground">{deal.note}</p>}
          </div>

          <section>
            <h2 className="mb-2 text-sm font-semibold text-foreground">กิจกรรม ({d.activities.length})</h2>
            {d.activities.length === 0 ? (
              <EmptyState message="ยังไม่มีกิจกรรม" />
            ) : (
              <div className="divide-y divide-tint/5 overflow-hidden rounded-xl border border-tint/10">
                {d.activities.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    <span className="rounded-md border border-tint/10 bg-tint/[0.03] px-1.5 py-0.5 text-[10px] text-muted-foreground">{activityLabel(a.type)}</span>
                    <span className={`min-w-0 flex-1 truncate ${a.done ? "text-muted-foreground line-through" : "text-foreground"}`}>{a.subject}</span>
                    {a.dueAt && <span className="shrink-0 text-[11px] text-muted-foreground">{formatThaiDateShort(a.dueAt.toISOString())}</span>}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-2 text-sm font-semibold text-foreground">เอกสาร ({d.documents.length})</h2>
            {d.documents.length === 0 ? (
              <EmptyState message="ยังไม่มีเอกสาร" />
            ) : (
              <div className="divide-y divide-tint/5 overflow-hidden rounded-xl border border-tint/10">
                {d.documents.map((doc) => (
                  <Link key={doc.id} href={`/crm/documents/${doc.id}`} className="flex items-center gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-tint/[0.02]">
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <span className="text-muted-foreground">{DOC_TYPE_META[doc.docType].short}</span>
                    <span className="min-w-0 flex-1 truncate text-foreground">{doc.number ?? "ร่าง"}</span>
                    <span className="shrink-0 tabular-nums text-foreground">{formatTHB(Number(doc.grandTotal))}</span>
                    <StatusBadge meta={DOC_STATUS_META[doc.status]} />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="lg:col-span-1">
          <div className="rounded-xl border border-tint/10 bg-card/60 p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">จัดการดีล</h2>
            <DealDetailActions deal={deal} customers={customerRows} stages={stages} users={userRows} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-tint/10 bg-card/60 p-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-base font-semibold text-foreground">{value}</div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="w-28 shrink-0 text-[11px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 text-foreground">{children}</dd>
    </div>
  );
}
