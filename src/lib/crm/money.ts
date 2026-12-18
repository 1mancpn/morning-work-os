// คำนวณเงิน/ภาษีของเอกสารการขาย — ทำเลขคณิตด้วย "จำนวนเต็มสตางค์" เพื่อเลี่ยง float drift
// ปัดเศษครั้งเดียวที่ยอดรวม ไม่ปัดรายบรรทัด. ฐานข้อมูลเก็บเป็น Decimal(12,2) แม่นอยู่แล้ว.

export type VatMode = "EXCLUSIVE" | "INCLUSIVE";

export type LineInput = { qty: number; unitPrice: number; discount?: number };

const r = Math.round;
const sat = (v: number) => r((Number(v) || 0) * 100); // บาท -> สตางค์
const baht = (s: number) => s / 100; // สตางค์ -> บาท (2dp พอดีเพราะเป็น int)

// ยอดบรรทัด (สตางค์) = qty * ราคาต่อหน่วย - ส่วนลดบรรทัด (ไม่ติดลบ)
export function lineAmountSatang({ qty, unitPrice, discount = 0 }: LineInput): number {
  return Math.max(0, r((Number(qty) || 0) * sat(unitPrice)) - sat(discount));
}

export type DocTotals = {
  lineAmounts: number[]; // ยอดแต่ละบรรทัด (บาท) สำหรับ snapshot item.amount
  subtotal: number;
  discount: number;
  vatAmount: number;
  grandTotal: number;
  whtAmount: number; // ภาษีหัก ณ ที่จ่าย
  netPayable: number; // ยอดชำระสุทธิ = grandTotal - whtAmount
};

// คำนวณยอดรวมเอกสาร. EXCLUSIVE: VAT บวกเพิ่มจากยอดสุทธิ. INCLUSIVE: ราคารวม VAT แล้ว ถอด VAT ออกมาแสดง.
// WHT (หัก ณ ที่จ่าย) คิดจากฐานก่อน VAT (netSat); ยอดชำระสุทธิ = grandTotal - WHT
export function computeDocTotals(
  items: LineInput[],
  opts: { vatMode: VatMode; vatRate?: number; docDiscount?: number; whtRate?: number },
): DocTotals {
  const vatRate = opts.vatRate ?? 7;
  const lineSat = items.map(lineAmountSatang);
  const subtotalSat = lineSat.reduce((a, b) => a + b, 0);
  const discountSat = sat(opts.docDiscount ?? 0);
  const netSat = Math.max(0, subtotalSat - discountSat);

  let vatSat: number;
  let grandSat: number;
  let baseSat: number; // ฐานคำนวณ WHT (มูลค่าก่อน VAT)
  if (opts.vatMode === "INCLUSIVE") {
    vatSat = r((netSat * vatRate) / (100 + vatRate)); // ถอด VAT จากยอดที่รวมแล้ว
    grandSat = netSat;
    baseSat = netSat - vatSat;
  } else {
    vatSat = r((netSat * vatRate) / 100);
    grandSat = netSat + vatSat;
    baseSat = netSat;
  }
  const whtSat = r((baseSat * (opts.whtRate ?? 0)) / 100);

  return {
    lineAmounts: lineSat.map(baht),
    subtotal: baht(subtotalSat),
    discount: baht(discountSat),
    vatAmount: baht(vatSat),
    grandTotal: baht(grandSat),
    whtAmount: baht(whtSat),
    netPayable: baht(grandSat - whtSat),
  };
}

// แปลงค่าที่อาจเป็น Prisma.Decimal / string / number ให้เป็น number
export function toNum(v: unknown): number {
  if (v == null) return 0;
  return Number(v);
}

// "1,234.50 บาท"
export function formatTHB(v: unknown): string {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(toNum(v));
}

// "1,234.50" (ไม่มีสัญลักษณ์สกุลเงิน) สำหรับตารางเอกสาร
export function formatAmount(v: unknown): string {
  return new Intl.NumberFormat("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(toNum(v));
}
