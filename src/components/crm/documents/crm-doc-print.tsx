// เอกสารใบกำกับภาษี/ใบเสร็จ/ใบเสนอราคา แบบ "กระดาษ" A4 — เรนเดอร์ฝั่งเซิร์ฟเวอร์ได้ (ไม่มี "use client")
// ใช้ทั้งหน้าพิมพ์ภายใน (CEO) และลิงก์สาธารณะส่งลูกค้า (/crm/doc/<token>)
// นี่คือ "กระดาษ" จึง hardcode สี bg-white/text-black ได้ (ข้อยกเว้นจาก theme token)
import type { DocType, DocStatus, Prisma } from "@prisma/client";
import { DOC_TYPE_META } from "@/lib/crm/crm-meta";
import { formatAmount, toNum } from "@/lib/crm/money";
import { bahtText } from "@/lib/crm/baht-text";
import { SELLER } from "@/lib/crm/company";
import { formatThaiDateShort } from "@/lib/utils";
import { CopyButton } from "@/components/crm/documents/copy-button";

export type PrintItem = {
  id: string;
  order: number;
  description: string;
  qty: number;
  unitPrice: number;
  discount: number;
  amount: number;
};

export type PrintDoc = {
  id: string;
  docType: DocType;
  number: string | null;
  status: DocStatus;
  issueDate: string | null;
  validUntil: string | null;
  dueDate: string | null;
  custName: string;
  custTaxId: string | null;
  custBranch: string | null;
  custAddress: string | null;
  custPhone: string | null;
  vatMode: string;
  vatRate: number;
  subtotal: number;
  discount: number;
  vatAmount: number;
  grandTotal: number;
  whtRate: number;
  whtAmount: number;
  notes: string | null;
  terms: string | null;
  items: PrintItem[];
};

type RawItem = {
  id: string;
  order: number;
  description: string;
  qty: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  discount: Prisma.Decimal;
  amount: Prisma.Decimal;
};

type RawDoc = {
  id: string;
  docType: DocType;
  number: string | null;
  status: DocStatus;
  issueDate: Date | null;
  validUntil: Date | null;
  dueDate: Date | null;
  custName: string;
  custTaxId: string | null;
  custBranch: string | null;
  custAddress: string | null;
  custPhone: string | null;
  vatMode: string;
  vatRate: Prisma.Decimal;
  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  vatAmount: Prisma.Decimal;
  grandTotal: Prisma.Decimal;
  whtRate: Prisma.Decimal;
  whtAmount: Prisma.Decimal;
  notes: string | null;
  terms: string | null;
  items: RawItem[];
};

// แปลงเรคคอร์ด Prisma (Decimal/Date) → plain object ตัวเลข/ISO สำหรับ <CrmDocPrint/>
export function serializePrintDoc(d: RawDoc): PrintDoc {
  return {
    id: d.id,
    docType: d.docType,
    number: d.number,
    status: d.status,
    issueDate: d.issueDate ? d.issueDate.toISOString() : null,
    validUntil: d.validUntil ? d.validUntil.toISOString() : null,
    dueDate: d.dueDate ? d.dueDate.toISOString() : null,
    custName: d.custName,
    custTaxId: d.custTaxId,
    custBranch: d.custBranch,
    custAddress: d.custAddress,
    custPhone: d.custPhone,
    vatMode: d.vatMode,
    vatRate: Number(d.vatRate),
    subtotal: Number(d.subtotal),
    discount: Number(d.discount),
    vatAmount: Number(d.vatAmount),
    grandTotal: Number(d.grandTotal),
    whtRate: Number(d.whtRate),
    whtAmount: Number(d.whtAmount),
    notes: d.notes,
    terms: d.terms,
    items: d.items.map((it) => ({
      id: it.id,
      order: it.order,
      description: it.description,
      qty: Number(it.qty),
      unitPrice: Number(it.unitPrice),
      discount: Number(it.discount),
      amount: Number(it.amount),
    })),
  };
}

const fmtQty = (n: number) => (Number.isInteger(n) ? n.toLocaleString("th-TH") : formatAmount(n));

// จัดโครงสร้างข้อความเงื่อนไข/หมายเหตุ: หัวข้อ "1." ตัวหนา, ข้อย่อย "1.1"/bullet เยื้อง, "หมายเหตุ:" จาง
function StructuredText({ text, cols }: { text: string; cols?: boolean }) {
  const lines = text.split("\n");
  const bi = cols ? "break-inside-avoid " : "";
  return (
    <div className={cols ? "gap-x-10 sm:columns-2" : undefined}>
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1.5" />;
        if (/^\d+\.\d/.test(line)) return <div key={i} className={bi + "pl-3 text-neutral-600"}>{line}</div>;
        if (/^\d+\.\s/.test(line)) return <div key={i} className={bi + "mt-2 font-semibold text-neutral-800"}>{line}</div>;
        if (/^[•·\-–]/.test(line)) return <div key={i} className={bi + "pl-3 text-neutral-600"}>{line}</div>;
        if (/^หมายเหตุ/.test(line)) return <div key={i} className={bi + "mt-0.5 text-[10px] italic text-neutral-500"}>{line}</div>;
        return <div key={i} className={bi + "text-neutral-600"}>{line}</div>;
      })}
    </div>
  );
}

function TotalRow({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex justify-between gap-6 border-b border-neutral-200 py-1 text-[12px]">
      <span className={muted ? "text-neutral-500" : "text-neutral-600"}>{label}</span>
      <span className="tabular-nums text-neutral-900">{value}</span>
    </div>
  );
}

export function CrmDocPrint({ doc }: { doc: PrintDoc }) {
  const meta = DOC_TYPE_META[doc.docType];
  const afterDiscount = doc.subtotal - doc.discount;
  const enLabel = doc.docType === "QUOTATION" ? "Quotation" : doc.docType === "INVOICE" ? "Tax Invoice" : "Receipt";

  return (
    <div className="crm-print-root mx-auto w-full max-w-[210mm] bg-white text-neutral-900">
      <style>{`
        .crm-print-root, .crm-print-root * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        @media print {
          /* ระยะขอบกำหนดที่ @page → มีขอบเท่ากันทุกหน้า (ไม่ใช่แค่หน้าแรก) */
          @page { size: A4; margin: 14mm 16mm; }
          html, body { background: #fff !important; }
          .crm-no-print { display: none !important; }
          /* กระดาษ: ตัด shadow/margin/border/ความกว้างคงที่ และ padding ในตัว (ใช้ @page margin แทน) */
          .crm-print-paper { box-shadow: none !important; margin: 0 !important; border-top-width: 0 !important; max-width: none !important; width: auto !important; }
          .crm-print-body { padding: 0 !important; }
          /* หัวตารางซ้ำทุกหน้า + ห้ามตัดแถว/บล็อกสำคัญกลางหน้า */
          thead { display: table-header-group; }
          tr, .crm-keep { break-inside: avoid; }
        }
        @media screen {
          .crm-print-paper { box-shadow: 0 0 0 1px rgba(0,0,0,0.08), 0 12px 48px rgba(0,0,0,0.12); }
        }
      `}</style>

      <div className="crm-print-paper relative mx-auto my-6 w-full max-w-[210mm] overflow-hidden border-t-4 border-neutral-900 bg-white text-neutral-900 print:my-0 print:shadow-none">
        <div className="crm-print-body px-[16mm] pb-[12mm] pt-7">
          {/* ===== หัวเอกสาร ===== */}
          <div className="crm-keep flex items-center justify-between gap-6 border-b-2 border-neutral-900 pb-4">
            <div className="flex items-center gap-3">
              {SELLER.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={SELLER.logoUrl} alt="logo" className="h-12 w-12 shrink-0 object-contain" />
              )}
              <div className="leading-tight">
                <div className="text-[17px] font-bold text-neutral-900">{SELLER.name}</div>
                {SELLER.nameEn && <div className="text-[11px] text-neutral-500">{SELLER.nameEn}</div>}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[22px] font-bold leading-none tracking-tight text-neutral-900">{meta.label}</div>
              <div className="mt-1 flex items-center justify-end gap-1.5">
                <span className="text-[10px] uppercase tracking-[0.25em] text-neutral-400">{enLabel}</span>
                <span className="border border-neutral-300 px-1.5 py-px text-[9px] text-neutral-500">ต้นฉบับ</span>
              </div>
              <div className="mt-2 text-xs text-neutral-600">
                <span className="text-neutral-400">เลขที่</span> <span className="font-semibold text-neutral-900">{doc.number ?? "(ร่าง)"}</span>
                <span className="mx-1.5 text-neutral-300">·</span>
                <span className="text-neutral-400">วันที่</span> <span className="font-medium">{doc.issueDate ? formatThaiDateShort(doc.issueDate) : "—"}</span>
              </div>
              {(doc.validUntil || doc.dueDate) && (
                <div className="mt-0.5 text-[11px] text-neutral-500">
                  {doc.validUntil && <span>ยืนราคาถึง {formatThaiDateShort(doc.validUntil)}</span>}
                  {doc.dueDate && <span>{doc.validUntil ? " · " : ""}ครบกำหนดชำระ {formatThaiDateShort(doc.dueDate)}</span>}
                </div>
              )}
            </div>
          </div>

          {/* ===== ผู้ขาย / ลูกค้า (สองคอลัมน์) ===== */}
          <div className="crm-keep mt-4 grid grid-cols-2 border border-neutral-300 sm:divide-x sm:divide-neutral-300">
            <div className="p-3.5 text-[11px] leading-relaxed text-neutral-600">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">ผู้ขาย / Seller</div>
              <div className="text-[13px] font-semibold text-neutral-900">{SELLER.name}</div>
              <div className="mt-0.5 space-y-0.5">
                <div>เลขประจำตัวผู้เสียภาษี {SELLER.taxId}{SELLER.branch ? ` (${SELLER.branch})` : ""}</div>
                {SELLER.address && <div className="whitespace-pre-line">{SELLER.address}</div>}
                {(SELLER.phone || SELLER.email) && <div>โทร. {SELLER.phone}{SELLER.phone && SELLER.email ? " · " : ""}{SELLER.email}</div>}
              </div>
            </div>
            <div className="border-l border-neutral-300 bg-neutral-50 p-3.5 text-[11px] leading-relaxed text-neutral-600">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">ลูกค้า / Customer</div>
              <div className="text-[13px] font-semibold text-neutral-900">{doc.custName}</div>
              <div className="mt-0.5 space-y-0.5">
                {doc.custTaxId && <div>เลขประจำตัวผู้เสียภาษี {doc.custTaxId}{doc.custBranch ? ` (${doc.custBranch})` : ""}</div>}
                {doc.custAddress && <div className="whitespace-pre-line">{doc.custAddress}</div>}
                {doc.custPhone && <div>โทร. {doc.custPhone}</div>}
              </div>
            </div>
          </div>

          {/* ===== รายการ ===== */}
          <table className="mt-4 w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-y-2 border-neutral-900 bg-neutral-100 text-left text-neutral-900">
                <th className="w-8 py-1.5 px-2.5 text-center text-[11px] font-semibold">#</th>
                <th className="py-1.5 px-2.5 text-[11px] font-semibold">รายการ</th>
                <th className="w-14 py-1.5 px-2.5 text-right text-[11px] font-semibold">จำนวน</th>
                <th className="w-24 py-1.5 px-2.5 text-right text-[11px] font-semibold">ราคา/หน่วย</th>
                <th className="w-28 py-1.5 px-2.5 text-right text-[11px] font-semibold">จำนวนเงิน</th>
              </tr>
            </thead>
            <tbody>
              {doc.items.map((it, i) => (
                <tr key={it.id} className="border-b border-neutral-200 align-top">
                  <td className="py-2 px-2.5 text-center tabular-nums text-neutral-400">{i + 1}</td>
                  <td className="py-2 px-2.5 whitespace-pre-line leading-snug text-neutral-800">{it.description}</td>
                  <td className="py-2 px-2.5 text-right tabular-nums">{fmtQty(it.qty)}</td>
                  <td className="py-2 px-2.5 text-right tabular-nums">{formatAmount(it.unitPrice)}</td>
                  <td className="py-2 px-2.5 text-right font-medium tabular-nums">{formatAmount(it.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* ===== สรุปยอด + ตัวอักษร ===== */}
          <div className="crm-keep mt-4 flex flex-col-reverse items-start justify-between gap-3 sm:flex-row">
            <div className="w-full max-w-[95mm] border border-neutral-300 px-3.5 py-2.5 text-[12px]">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">จำนวนเงินเป็นตัวอักษร</div>
              <div className="mt-0.5 font-semibold text-neutral-900">({bahtText(doc.grandTotal)})</div>
            </div>
            <div className="w-full sm:w-72">
              <TotalRow label="รวมเป็นเงิน" value={formatAmount(doc.subtotal)} />
              {doc.discount > 0 && <TotalRow label="ส่วนลด" value={`-${formatAmount(doc.discount)}`} muted />}
              {doc.discount > 0 && <TotalRow label="ราคาหลังหักส่วนลด" value={formatAmount(afterDiscount)} />}
              <TotalRow label={`ภาษีมูลค่าเพิ่ม ${toNum(doc.vatRate)}%`} value={formatAmount(doc.vatAmount)} />
              {doc.whtAmount > 0 && <TotalRow label="จำนวนเงินรวมทั้งสิ้น" value={formatAmount(doc.grandTotal)} />}
              {doc.whtAmount > 0 && <TotalRow label={`หัก ณ ที่จ่าย ${toNum(doc.whtRate)}%`} value={`-${formatAmount(doc.whtAmount)}`} muted />}
              <div className="mt-2 flex items-center justify-between gap-6 bg-neutral-900 px-4 py-2.5 text-white">
                <span className="text-[13px] font-medium">{doc.whtAmount > 0 ? "ยอดชำระสุทธิ" : "จำนวนเงินรวมทั้งสิ้น"}</span>
                <span className="text-base font-bold tabular-nums">{formatAmount(doc.grandTotal - doc.whtAmount)}</span>
              </div>
            </div>
          </div>

          {/* ===== หมายเหตุ / เงื่อนไข ===== */}
          {(doc.notes || doc.terms) && (
            <div className="mt-6 space-y-4 border-t border-neutral-300 pt-4 text-[11px] leading-relaxed">
              {doc.notes && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">หมายเหตุ</div>
                  <StructuredText text={doc.notes} />
                </div>
              )}
              {doc.terms && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">เงื่อนไข</div>
                  <StructuredText text={doc.terms} cols />
                </div>
              )}
            </div>
          )}

          {/* ===== ช่องทางการชำระเงิน ===== */}
          {SELLER.bank && (
            <div className="crm-keep mt-8 max-w-[100mm] border border-neutral-300 p-3.5 text-xs leading-relaxed">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">ช่องทางการชำระเงิน</div>
              <div className="text-neutral-700"><span className="text-neutral-500">ชื่อบัญชี</span> {SELLER.bank.accountName}</div>
              <div className="text-neutral-700"><span className="text-neutral-500">ธนาคาร</span> {SELLER.bank.bankName} สาขา {SELLER.bank.branch}</div>
              <div className="flex items-center gap-2 text-neutral-700">
                <span><span className="text-neutral-500">เลขที่บัญชี</span> <span className="font-semibold tracking-wide">{SELLER.bank.accountNo}</span></span>
                <CopyButton value={SELLER.bank.accountNo} />
              </div>
            </div>
          )}

          {/* ===== ลายเซ็น ===== */}
          <div className="crm-keep mt-12 grid grid-cols-2 gap-12 text-center text-xs">
            <div>
              <div className="h-12" />
              <div className="mx-auto w-48 border-t border-neutral-400 pt-2 text-neutral-700">ผู้สั่งซื้อสินค้า / ผู้อนุมัติ</div>
              <div className="mt-2 text-[11px] text-neutral-500">(______________________)</div>
              <div className="mt-1.5 text-[10px] text-neutral-400">วันที่ ____ / ____ / ______</div>
            </div>
            <div>
              <div className="h-12" />
              <div className="mx-auto w-48 border-t border-neutral-400 pt-2 text-neutral-700">ผู้มีอำนาจลงนาม</div>
              <div className="mt-2 text-[11px] text-neutral-600">({SELLER.signerName})</div>
              <div className="text-[10px] text-neutral-400">{SELLER.name}</div>
              <div className="mt-1 text-[10px] text-neutral-400">วันที่ ____ / ____ / ______</div>
            </div>
          </div>

          {/* ===== ท้ายกระดาษ ===== */}
          <div className="mt-8 border-t border-neutral-300 pt-3 text-center text-[10px] text-neutral-400">
            {SELLER.name} · {SELLER.website}{SELLER.line ? ` · LINE ${SELLER.line}` : ""}
          </div>
        </div>
      </div>
    </div>
  );
}
