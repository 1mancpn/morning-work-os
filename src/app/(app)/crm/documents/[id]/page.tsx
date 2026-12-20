import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Printer, ArrowLeft, ArrowRight, Pencil, History } from "lucide-react";
import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/common/status-badge";
import { DocumentEditor, type EditorInitial } from "@/components/crm/documents/document-editor";
import { DocumentActions } from "@/components/crm/documents/document-actions";
import { DOC_TYPE_META, DOC_STATUS_META } from "@/lib/crm/crm-meta";
import { formatAmount, formatTHB } from "@/lib/crm/money";
import { bahtText } from "@/lib/crm/baht-text";
import { formatThaiDate, formatThaiDateShort } from "@/lib/utils";

export default async function DocumentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const { id } = await params;
  const { edit } = await searchParams;
  const doc = await prisma.salesDocument.findUnique({
    where: { id },
    include: {
      items: { orderBy: { order: "asc" } },
      customer: { select: { name: true } },
      deal: { select: { id: true, title: true } },
      sourceDoc: { select: { id: true, number: true, docType: true } },
      derivedDocs: { select: { id: true, number: true, docType: true } },
      versions: { orderBy: { version: "desc" }, select: { id: true, version: true, note: true, createdByName: true, createdAt: true, snapshot: true } },
    },
  });
  if (!doc) notFound();

  const meta = DOC_TYPE_META[doc.docType];
  const printLink = (
    <Button asChild size="sm" variant="outline">
      <Link href={`/crm/documents/${doc.id}/print`} target="_blank"><Printer className="size-4" /> พิมพ์ / PDF</Link>
    </Button>
  );

  // ===== DRAFT หรือ ออกเลขแล้ว+กดแก้ไข (revise) → ฟอร์มแก้ไข =====
  const isRevise = doc.status !== "DRAFT" && doc.status !== "VOID" && edit === "1";
  if (doc.status === "DRAFT" || isRevise) {
    const [customers, deals, users] = await Promise.all([
      prisma.customer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, legalName: true, taxId: true, branch: true, address: true, phone: true } }),
      prisma.deal.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, title: true } }),
      prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    ]);

    const initial: EditorInitial = {
      id: doc.id,
      docType: doc.docType,
      customerId: doc.customerId,
      custName: doc.custName,
      custTaxId: doc.custTaxId,
      custBranch: doc.custBranch,
      custAddress: doc.custAddress,
      custPhone: doc.custPhone,
      vatMode: doc.vatMode,
      vatRate: Number(doc.vatRate),
      whtRate: Number(doc.whtRate),
      docDiscount: Number(doc.discount),
      validUntil: doc.validUntil ? doc.validUntil.toISOString() : null,
      dueDate: doc.dueDate ? doc.dueDate.toISOString() : null,
      notes: doc.notes,
      terms: doc.terms,
      dealId: doc.dealId,
      ownerId: doc.ownerId,
      items: doc.items.map((it) => ({ description: it.description, qty: Number(it.qty), unitPrice: Number(it.unitPrice), discount: Number(it.discount) })),
    };

    return (
      <div>
        <PageHeader
          title={<span className="flex items-center gap-2">{meta.label} <StatusBadge meta={DOC_STATUS_META[doc.status]} /></span>}
          description={
            isRevise
              ? `แก้ไข ${doc.number} → จะบันทึกเป็นเวอร์ชัน ${doc.version + 1} (เลขเดิม เก็บของเก่าไว้)`
              : "ร่าง — แก้ไขได้ก่อนออกเลข"
          }
          actions={
            <>
              <Button asChild size="sm" variant="ghost">
                <Link href={isRevise ? `/crm/documents/${doc.id}` : "/crm/documents"}><ArrowLeft className="size-4" /> {isRevise ? "ยกเลิก" : "กลับ"}</Link>
              </Button>
              {printLink}
            </>
          }
        />
        {!isRevise && (
          <div className="mb-6 rounded-xl border border-tint/10 bg-card/60 p-4">
            <DocumentActions doc={{ id: doc.id, docType: doc.docType, status: doc.status, number: doc.number, shareToken: doc.shareToken }} />
          </div>
        )}
        <DocumentEditor mode={isRevise ? "revise" : "edit"} initial={initial} customers={customers} deals={deals} users={users} />
      </div>
    );
  }

  // ===== ออกเลขแล้ว → สรุป read-only + actions =====
  const afterDiscount = Number(doc.subtotal) - Number(doc.discount);
  const chainLink = (d: { id: string; number: string | null; docType: typeof doc.docType }) => (
    <Link href={`/crm/documents/${d.id}`} className="text-sky-600 hover:underline dark:text-sky-300">
      {DOC_TYPE_META[d.docType].short} {d.number ?? "(ร่าง)"}
    </Link>
  );

  const canRevise = doc.status !== "VOID";

  return (
    <div>
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            {meta.label} <StatusBadge meta={DOC_STATUS_META[doc.status]} />
            {doc.version > 1 && (
              <span className="rounded-full border border-tint/15 bg-tint/[0.04] px-2 py-0.5 text-[11px] font-medium text-muted-foreground">เวอร์ชัน {doc.version}</span>
            )}
          </span>
        }
        description={doc.number ?? undefined}
        actions={
          <>
            <Button asChild size="sm" variant="ghost"><Link href="/crm/documents"><ArrowLeft className="size-4" /> กลับ</Link></Button>
            {canRevise && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/crm/documents/${doc.id}?edit=1`}><Pencil className="size-4" /> แก้ไข (เวอร์ชันใหม่)</Link>
              </Button>
            )}
            {printLink}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {(doc.sourceDoc || doc.derivedDocs.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-tint/10 bg-card/60 px-4 py-2 text-sm">
              {doc.sourceDoc && <span className="inline-flex items-center gap-1 text-muted-foreground"><ArrowLeft className="size-3.5" /> จาก {chainLink(doc.sourceDoc)}</span>}
              {doc.derivedDocs.map((d) => (
                <span key={d.id} className="inline-flex items-center gap-1 text-muted-foreground"><ArrowRight className="size-3.5" /> {chainLink(d)}</span>
              ))}
            </div>
          )}

          {/* ลูกค้า */}
          <div className="rounded-xl border border-tint/10 bg-card/60 p-4">
            <h3 className="mb-2 text-sm font-semibold text-foreground">ลูกค้า</h3>
            <div className="text-sm leading-relaxed text-foreground">
              <div className="font-medium">{doc.custName}</div>
              {doc.custTaxId && <div className="text-xs text-muted-foreground">เลขผู้เสียภาษี: {doc.custTaxId}</div>}
              {doc.custBranch && <div className="text-xs text-muted-foreground">{doc.custBranch}</div>}
              {doc.custAddress && <div className="text-xs whitespace-pre-line text-muted-foreground">{doc.custAddress}</div>}
              {doc.custPhone && <div className="text-xs text-muted-foreground">โทร. {doc.custPhone}</div>}
            </div>
            <Separator className="my-3 bg-tint/10" />
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-3">
              <div>วันที่ออก: <span className="text-foreground">{doc.issueDate ? formatThaiDateShort(doc.issueDate) : "—"}</span></div>
              {doc.validUntil && <div>ยืนราคาถึง: <span className="text-foreground">{formatThaiDateShort(doc.validUntil)}</span></div>}
              {doc.dueDate && <div>ครบกำหนด: <span className="text-foreground">{formatThaiDateShort(doc.dueDate)}</span></div>}
              {doc.deal && <div>ดีล: <span className="text-foreground">{doc.deal.title}</span></div>}
            </div>
          </div>

          {/* รายการ */}
          <div className="overflow-hidden rounded-xl border border-tint/10 bg-card/60">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-tint/10 text-left text-[11px] text-muted-foreground">
                  <th className="w-10 px-3 py-2 text-center">#</th>
                  <th className="px-3 py-2">รายการ</th>
                  <th className="px-3 py-2 text-right">จำนวน</th>
                  <th className="px-3 py-2 text-right">ราคา/หน่วย</th>
                  <th className="px-3 py-2 text-right">จำนวนเงิน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tint/5">
                {doc.items.map((it, i) => (
                  <tr key={it.id}>
                    <td className="px-3 py-2 text-center tabular-nums text-muted-foreground">{i + 1}</td>
                    <td className="px-3 py-2 text-foreground">{it.description}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground">{Number(it.qty).toLocaleString("th-TH")}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground">{formatAmount(it.unitPrice)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground">{formatAmount(it.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* สรุป */}
          <div className="rounded-xl border border-tint/10 bg-card/60 p-4">
            <dl className="ml-auto max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">รวมเป็นเงิน</dt><dd className="tabular-nums">{formatAmount(doc.subtotal)}</dd></div>
              {Number(doc.discount) > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">ส่วนลด</dt><dd className="tabular-nums">-{formatAmount(doc.discount)}</dd></div>}
              {Number(doc.discount) > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">หลังหักส่วนลด</dt><dd className="tabular-nums">{formatAmount(afterDiscount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted-foreground">VAT {Number(doc.vatRate)}%</dt><dd className="tabular-nums">{formatAmount(doc.vatAmount)}</dd></div>
              <Separator className="my-2 bg-tint/10" />
              <div className="flex justify-between text-base font-semibold"><dt>รวมทั้งสิ้น</dt><dd className="tabular-nums">{formatTHB(doc.grandTotal)}</dd></div>
            </dl>
            <p className="mt-2 text-right text-xs text-muted-foreground">({bahtText(Number(doc.grandTotal))})</p>
          </div>

          {(doc.notes || doc.terms) && (
            <div className="rounded-xl border border-tint/10 bg-card/60 p-4 text-sm">
              {doc.notes && <p className="text-muted-foreground"><span className="font-medium text-foreground">หมายเหตุ: </span>{doc.notes}</p>}
              {doc.terms && <p className="mt-1 text-muted-foreground"><span className="font-medium text-foreground">เงื่อนไข: </span>{doc.terms}</p>}
            </div>
          )}
        </div>

        {/* การจัดการ */}
        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-xl border border-tint/10 bg-card/60 p-4">
            <h3 className="mb-3 text-sm font-semibold text-foreground">จัดการเอกสาร</h3>
            <DocumentActions doc={{ id: doc.id, docType: doc.docType, status: doc.status, number: doc.number, shareToken: doc.shareToken }} />
          </div>

          {doc.versions.length > 0 && (
            <div className="rounded-xl border border-tint/10 bg-card/60 p-4">
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <History className="size-4" /> ประวัติเวอร์ชัน
              </h3>
              <ul className="space-y-1.5 text-sm">
                <li className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2">
                  <span className="font-medium text-foreground">เวอร์ชัน {doc.version} <span className="text-xs font-normal text-emerald-600 dark:text-emerald-400">(ปัจจุบัน)</span></span>
                  <span className="text-xs tabular-nums text-muted-foreground">{formatAmount(doc.grandTotal)}</span>
                </li>
                {doc.versions.map((v) => {
                  const snap = v.snapshot as { grandTotal?: number } | null;
                  return (
                    <li key={v.id}>
                      <Link href={`/crm/documents/${doc.id}/version/${v.version}`} className="flex items-start justify-between gap-2 rounded-lg border border-tint/10 px-3 py-2 hover:bg-tint/[0.03]">
                        <span className="min-w-0">
                          <span className="font-medium text-foreground">เวอร์ชัน {v.version}</span>
                          <span className="block text-[11px] text-muted-foreground">
                            {formatThaiDate(v.createdAt)}{v.createdByName ? ` · ${v.createdByName}` : ""}
                          </span>
                          {v.note && <span className="block truncate text-[11px] italic text-muted-foreground">“{v.note}”</span>}
                        </span>
                        {typeof snap?.grandTotal === "number" && (
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatAmount(snap.grandTotal)}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
