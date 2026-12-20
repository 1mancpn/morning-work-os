"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, Save } from "lucide-react";
import type { DocType } from "@prisma/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/common/date-picker";
import { DOC_TYPE_META, DOC_TYPE_ORDER } from "@/lib/crm/crm-meta";
import { computeDocTotals, formatAmount, type VatMode } from "@/lib/crm/money";
import { bahtText } from "@/lib/crm/baht-text";
import { createDocument, updateDocument, reviseDocument } from "@/lib/actions/crm-documents";

export type EditorCustomer = { id: string; name: string; legalName: string | null; taxId: string | null; branch: string | null; address: string | null; phone: string | null };
export type EditorDeal = { id: string; title: string };
export type EditorUser = { id: string; name: string | null };
export type EditorItem = { description: string; qty: number; unitPrice: number; discount: number };

export type EditorInitial = {
  id: string;
  docType: DocType;
  customerId: string | null;
  custName: string;
  custTaxId: string | null;
  custBranch: string | null;
  custAddress: string | null;
  custPhone: string | null;
  vatMode: string;
  vatRate: number;
  whtRate: number;
  docDiscount: number;
  validUntil: string | null;
  dueDate: string | null;
  notes: string | null;
  terms: string | null;
  dealId: string | null;
  ownerId: string | null;
  items: EditorItem[];
};

export type EditorDefaults = Partial<{
  docType: DocType;
  customerId: string;
  dealId: string;
  custName: string;
  custTaxId: string | null;
  custBranch: string | null;
  custAddress: string | null;
  custPhone: string | null;
}>;

const NONE = "__none__";
const emptyItem = (): EditorItem => ({ description: "", qty: 1, unitPrice: 0, discount: 0 });

export function DocumentEditor({
  mode,
  initial,
  defaults,
  customers,
  deals,
  users,
}: {
  mode: "create" | "edit" | "revise";
  initial?: EditorInitial;
  defaults?: EditorDefaults;
  customers: EditorCustomer[];
  deals: EditorDeal[];
  users: EditorUser[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [docType, setDocType] = useState<DocType>(initial?.docType ?? defaults?.docType ?? "QUOTATION");
  const [customerId, setCustomerId] = useState<string>(initial?.customerId ?? defaults?.customerId ?? "");
  const [custName, setCustName] = useState(initial?.custName ?? defaults?.custName ?? "");
  const [custTaxId, setCustTaxId] = useState(initial?.custTaxId ?? defaults?.custTaxId ?? "");
  const [custBranch, setCustBranch] = useState(initial?.custBranch ?? defaults?.custBranch ?? "");
  const [custAddress, setCustAddress] = useState(initial?.custAddress ?? defaults?.custAddress ?? "");
  const [custPhone, setCustPhone] = useState(initial?.custPhone ?? defaults?.custPhone ?? "");
  const [vatMode, setVatMode] = useState<VatMode>((initial?.vatMode as VatMode) ?? "EXCLUSIVE");
  const [vatRate, setVatRate] = useState<number>(initial?.vatRate ?? 7);
  const [whtRate, setWhtRate] = useState<number>(initial?.whtRate ?? 0);
  const [docDiscount, setDocDiscount] = useState<number>(initial?.docDiscount ?? 0);
  const [items, setItems] = useState<EditorItem[]>(initial?.items?.length ? initial.items : [emptyItem()]);
  // ใบเสนอราคาใหม่: ตั้งค่าเริ่ม "ยืนราคา" 30 วันจากวันนี้
  const [validUntil, setValidUntil] = useState<Date | null>(
    initial?.validUntil ? new Date(initial.validUntil) : initial ? null : new Date(Date.now() + 30 * 86400000),
  );
  const [dueDate, setDueDate] = useState<Date | null>(initial?.dueDate ? new Date(initial.dueDate) : null);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [terms, setTerms] = useState(initial?.terms ?? "");
  const [dealId, setDealId] = useState<string>(initial?.dealId ?? defaults?.dealId ?? "");
  const [ownerId, setOwnerId] = useState<string>(initial?.ownerId ?? "");
  const [reason, setReason] = useState(""); // เหตุผลการแก้ไข (โหมด revise)

  const totals = useMemo(
    () => computeDocTotals(items.map((it) => ({ qty: it.qty, unitPrice: it.unitPrice, discount: it.discount })), { vatMode, vatRate, docDiscount, whtRate }),
    [items, vatMode, vatRate, docDiscount, whtRate],
  );

  function pickCustomer(id: string) {
    setCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (c) {
      setCustName(c.legalName || c.name);
      setCustTaxId(c.taxId ?? "");
      setCustBranch(c.branch ?? "");
      setCustAddress(c.address ?? "");
      setCustPhone(c.phone ?? "");
    }
  }

  function updateItem(i: number, patch: Partial<EditorItem>) {
    setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }
  function addItem() {
    setItems((arr) => [...arr, emptyItem()]);
  }
  function removeItem(i: number) {
    setItems((arr) => (arr.length <= 1 ? arr : arr.filter((_, idx) => idx !== i)));
  }

  function submit() {
    if (!custName.trim()) {
      toast.error("กรุณากรอกชื่อลูกค้า");
      return;
    }
    if (items.every((it) => !it.description.trim())) {
      toast.error("กรุณากรอกรายการอย่างน้อย 1 รายการ");
      return;
    }
    const input = {
      docType,
      customerId: customerId || null,
      custName: custName.trim(),
      custTaxId: custTaxId || null,
      custBranch: custBranch || null,
      custAddress: custAddress || null,
      custPhone: custPhone || null,
      vatMode,
      vatRate,
      whtRate,
      docDiscount,
      validUntil: validUntil ? validUntil.toISOString() : null,
      dueDate: dueDate ? dueDate.toISOString() : null,
      notes: notes || null,
      terms: terms || null,
      dealId: dealId || null,
      ownerId: ownerId || null,
      items: items
        .filter((it) => it.description.trim())
        .map((it) => ({ description: it.description.trim(), qty: it.qty, unitPrice: it.unitPrice, discount: it.discount })),
    };
    startTransition(async () => {
      try {
        const res =
          mode === "revise" && initial
            ? await reviseDocument(initial.id, input, reason)
            : mode === "edit" && initial
              ? await updateDocument(initial.id, input)
              : await createDocument(input);
        toast.success(mode === "revise" ? "บันทึกเป็นเวอร์ชันใหม่แล้ว" : mode === "edit" ? "บันทึกแล้ว" : "สร้างเอกสารแล้ว");
        router.push(`/crm/documents/${res.id}`);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {/* ===== ประเภท & ลูกค้า ===== */}
        <section className="rounded-xl border border-tint/10 bg-card/60 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>ประเภทเอกสาร</Label>
              <Select value={docType} onValueChange={(v) => setDocType(v as DocType)} disabled={mode !== "create"}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DOC_TYPE_ORDER.map((t) => <SelectItem key={t} value={t}>{DOC_TYPE_META[t].label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>เลือกลูกค้า (ดึงข้อมูลอัตโนมัติ)</Label>
              <Select value={customerId || NONE} onValueChange={(v) => (v === NONE ? setCustomerId("") : pickCustomer(v))}>
                <SelectTrigger className="w-full"><SelectValue placeholder="— ไม่ระบุ / กรอกเอง —" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>— ไม่ระบุ / กรอกเอง —</SelectItem>
                  {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator className="my-4 bg-tint/10" />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>ชื่อลูกค้า (สำหรับใบกำกับภาษี) *</Label>
              <Input value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="ชื่อจดทะเบียน/บุคคล" />
            </div>
            <div className="space-y-1.5">
              <Label>เลขประจำตัวผู้เสียภาษี</Label>
              <Input value={custTaxId} onChange={(e) => setCustTaxId(e.target.value)} placeholder="13 หลัก" />
            </div>
            <div className="space-y-1.5">
              <Label>สาขา</Label>
              <Input value={custBranch} onChange={(e) => setCustBranch(e.target.value)} placeholder="สำนักงานใหญ่ / สาขาที่ NNNNN" />
            </div>
            <div className="space-y-1.5">
              <Label>โทรศัพท์</Label>
              <Input value={custPhone} onChange={(e) => setCustPhone(e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>ที่อยู่</Label>
              <Textarea value={custAddress} onChange={(e) => setCustAddress(e.target.value)} rows={2} />
            </div>
          </div>
        </section>

        {/* ===== รายการ ===== */}
        <section className="rounded-xl border border-tint/10 bg-card/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">รายการ</h3>
            <Button type="button" size="sm" variant="outline" onClick={addItem}><Plus className="size-3.5" /> เพิ่มรายการ</Button>
          </div>
          <div className="space-y-2">
            <div className="hidden gap-2 px-1 text-[11px] font-medium text-muted-foreground sm:grid sm:grid-cols-[1fr_90px_120px_120px_120px_32px]">
              <div>รายการ</div>
              <div className="text-right">จำนวน</div>
              <div className="text-right">ราคาต่อหน่วย</div>
              <div className="text-right">ส่วนลด</div>
              <div className="text-right">จำนวนเงิน</div>
              <div />
            </div>
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border border-tint/10 bg-tint/[0.02] p-2 sm:grid-cols-[1fr_90px_120px_120px_120px_32px] sm:items-center sm:border-0 sm:bg-transparent sm:p-1">
                <Input value={it.description} onChange={(e) => updateItem(i, { description: e.target.value })} placeholder="รายละเอียด" />
                <Input type="number" inputMode="decimal" value={it.qty} onChange={(e) => updateItem(i, { qty: Number(e.target.value) })} className="text-right" />
                <Input type="number" inputMode="decimal" value={it.unitPrice} onChange={(e) => updateItem(i, { unitPrice: Number(e.target.value) })} className="text-right" />
                <Input type="number" inputMode="decimal" value={it.discount} onChange={(e) => updateItem(i, { discount: Number(e.target.value) })} className="text-right" />
                <div className="text-right text-sm tabular-nums text-muted-foreground">{formatAmount(totals.lineAmounts[i] ?? 0)}</div>
                <button type="button" onClick={() => removeItem(i)} className="justify-self-end rounded p-1 text-muted-foreground hover:text-rose-500" aria-label="ลบรายการ">
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* ===== เงื่อนไข / โน้ต / วันที่ ===== */}
        <section className="rounded-xl border border-tint/10 bg-card/60 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>การคิด VAT</Label>
              <Select value={vatMode} onValueChange={(v) => setVatMode(v as VatMode)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="EXCLUSIVE">ไม่รวม VAT</SelectItem>
                  <SelectItem value="INCLUSIVE">รวม VAT แล้ว</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>อัตรา VAT (%)</Label>
              <Input type="number" inputMode="decimal" value={vatRate} onChange={(e) => setVatRate(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>ส่วนลดท้ายบิล</Label>
              <Input type="number" inputMode="decimal" value={docDiscount} onChange={(e) => setDocDiscount(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>หัก ณ ที่จ่าย (%)</Label>
              <Input type="number" inputMode="decimal" value={whtRate} onChange={(e) => setWhtRate(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label>ผู้รับผิดชอบ</Label>
              <Select value={ownerId || NONE} onValueChange={(v) => setOwnerId(v === NONE ? "" : v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="— ไม่ระบุ —" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>— ไม่ระบุ —</SelectItem>
                  {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.name ?? u.id}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>ยืนราคาถึง (ใบเสนอราคา)</Label>
              <DatePicker value={validUntil} onChange={(d) => setValidUntil(d ?? null)} />
            </div>
            <div className="space-y-1.5">
              <Label>ครบกำหนดชำระ (ใบแจ้งหนี้)</Label>
              <DatePicker value={dueDate} onChange={(d) => setDueDate(d ?? null)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>ดีลที่เกี่ยวข้อง</Label>
              <Select value={dealId || NONE} onValueChange={(v) => setDealId(v === NONE ? "" : v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="— ไม่ระบุ —" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>— ไม่ระบุ —</SelectItem>
                  {deals.map((d) => <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>หมายเหตุ</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>เงื่อนไข</Label>
              <Textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={2} />
            </div>
          </div>
        </section>
      </div>

      {/* ===== สรุปยอด (sticky) ===== */}
      <aside className="lg:sticky lg:top-4 lg:self-start">
        <div className="rounded-xl border border-tint/10 bg-card/60 p-4">
          <h3 className="mb-3 text-sm font-semibold text-foreground">สรุปยอด</h3>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">รวมเป็นเงิน</dt><dd className="tabular-nums">{formatAmount(totals.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">ส่วนลด</dt><dd className="tabular-nums">{formatAmount(totals.discount)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">ภาษีมูลค่าเพิ่ม {vatRate}%</dt><dd className="tabular-nums">{formatAmount(totals.vatAmount)}</dd></div>
            <Separator className="my-2 bg-tint/10" />
            <div className="flex justify-between text-base font-semibold"><dt>รวมทั้งสิ้น</dt><dd className="tabular-nums">{formatAmount(totals.grandTotal)}</dd></div>
            {whtRate > 0 && <div className="flex justify-between text-amber-600 dark:text-amber-400"><dt>หัก ณ ที่จ่าย {whtRate}%</dt><dd className="tabular-nums">-{formatAmount(totals.whtAmount)}</dd></div>}
            {whtRate > 0 && <div className="flex justify-between text-base font-semibold"><dt>ยอดชำระสุทธิ</dt><dd className="tabular-nums">{formatAmount(totals.netPayable)}</dd></div>}
          </dl>
          <p className="mt-2 rounded-md bg-tint/[0.04] px-2 py-1.5 text-xs text-muted-foreground">({bahtText(totals.grandTotal)})</p>
          {mode === "revise" && (
            <div className="mt-4 space-y-1.5">
              <Label className="text-xs">เหตุผลการแก้ไข (เก็บในประวัติ)</Label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="เช่น ปรับยอด / แก้รายละเอียดตามที่ลูกค้าขอ" />
              <p className="text-[11px] text-muted-foreground">เอกสารเดิมจะถูกเก็บเป็นเวอร์ชันเก่า ใช้เลขเดิม</p>
            </div>
          )}
          <Button type="button" className="mt-4 w-full" onClick={submit} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {mode === "revise" ? "บันทึกเป็นเวอร์ชันใหม่" : mode === "edit" ? "บันทึก" : "สร้างเอกสาร"}
          </Button>
        </div>
      </aside>
    </div>
  );
}
