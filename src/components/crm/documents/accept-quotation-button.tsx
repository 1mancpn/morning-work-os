"use client";

import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { acceptQuotationByToken } from "@/lib/actions/crm-public";

// ปุ่มให้ลูกค้ากด "ยอมรับใบเสนอราคา" บนหน้าสาธารณะ (ซ่อนเวลาพิมพ์)
export function AcceptQuotationButton({ token, accepted }: { token: string; accepted: boolean }) {
  const [done, setDone] = useState(accepted);
  const [pending, start] = useTransition();

  if (done) {
    return (
      <div className="crm-no-print mx-auto mt-4 flex max-w-[210mm] items-center justify-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
        <Check className="size-4" /> ยอมรับใบเสนอราคานี้แล้ว — ขอบคุณครับ
      </div>
    );
  }

  return (
    <div className="crm-no-print mx-auto mt-4 flex max-w-[210mm] flex-col items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-4 text-center sm:flex-row sm:text-left">
      <span className="text-sm text-neutral-600">หากท่านยอมรับใบเสนอราคานี้ กรุณากดยืนยันเพื่อแจ้งทางเรา</span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              await acceptQuotationByToken(token);
              setDone(true);
              toast.success("ยอมรับใบเสนอราคาแล้ว");
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ");
            }
          })
        }
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-700 disabled:opacity-50"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} ยอมรับใบเสนอราคา
      </button>
    </div>
  );
}
