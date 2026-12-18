"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Hash, ArrowRightLeft, Ban, Trash2, Link2, Copy, Loader2, Mail } from "lucide-react";
import type { DocType, DocStatus } from "@prisma/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DOC_TYPE_META, DOC_STATUS_META } from "@/lib/crm/crm-meta";
import {
  issueDocument,
  setDocStatus,
  convertDocument,
  voidDocument,
  deleteDocument,
  regenerateShareToken,
  revokeShareToken,
  sendDocumentEmail,
} from "@/lib/actions/crm-documents";

export type ActionDoc = {
  id: string;
  docType: DocType;
  status: DocStatus;
  number: string | null;
  shareToken: string | null;
};

const STATUS_CHOICES: DocStatus[] = ["SENT", "ACCEPTED", "PAID"];

export function DocumentActions({ doc }: { doc: ActionDoc }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);

  const canConvert = doc.docType !== "RECEIPT" && doc.status !== "DRAFT" && doc.status !== "VOID";
  const convertLabel = doc.docType === "QUOTATION" ? "แปลงเป็นใบกำกับภาษี" : "แปลงเป็นใบเสร็จ";
  const shareUrl = doc.shareToken
    ? (typeof window !== "undefined" ? `${window.location.origin}` : "") + `/crm/doc/${doc.shareToken}`
    : "";

  function run(fn: () => Promise<unknown>, ok: string, after?: (res: unknown) => void) {
    startTransition(async () => {
      try {
        const res = await fn();
        toast.success(ok);
        if (after) after(res);
        else router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ");
      }
    });
  }

  function copyShare() {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      toast.success("คัดลอกลิงก์แล้ว");
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {doc.status === "DRAFT" && (
          <Button size="sm" disabled={pending} onClick={() => run(() => issueDocument(doc.id), "ออกเลขเอกสารแล้ว")}>
            <Hash className="size-4" /> ออกเลข / ส่ง
          </Button>
        )}

        {doc.status !== "DRAFT" && doc.status !== "VOID" && (
          <Select disabled={pending} value={doc.status} onValueChange={(v) => run(() => setDocStatus(doc.id, v), "อัปเดตสถานะแล้ว")}>
            <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUS_CHOICES.map((s) => <SelectItem key={s} value={s}>{DOC_STATUS_META[s].label}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        {canConvert && (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
              run(
                () => convertDocument(doc.id),
                "สร้างเอกสารต่อเนื่องแล้ว",
                (res) => {
                  const r = res as { id?: string };
                  if (r?.id) router.push(`/crm/documents/${r.id}`);
                  else router.refresh();
                },
              )
            }
          >
            <ArrowRightLeft className="size-4" /> {convertLabel}
          </Button>
        )}

        {doc.status !== "VOID" && (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => voidDocument(doc.id), "ยกเลิกเอกสารแล้ว")}>
            <Ban className="size-4" /> ยกเลิก
          </Button>
        )}

        {doc.status === "DRAFT" && !doc.number && (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => deleteDocument(doc.id), "ลบเอกสารแล้ว", () => router.push("/crm/documents"))}
            className="text-rose-500 hover:text-rose-600"
          >
            <Trash2 className="size-4" /> ลบ
          </Button>
        )}
        {pending && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      </div>

      {/* ===== ลิงก์สาธารณะ ===== */}
      <div className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
        <div className="mb-2 flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Link2 className="size-4" /> ลิงก์สำหรับลูกค้า
        </div>
        {doc.shareToken ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="h-8 w-full rounded-md border border-tint/10 bg-tint/5 px-2 text-xs text-muted-foreground focus:outline-none"
              />
              <Button size="sm" variant="outline" onClick={copyShare}><Copy className="size-3.5" /> {copied ? "คัดลอกแล้ว" : "คัดลอก"}</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => sendDocumentEmail(doc.id), "ส่งอีเมลให้ลูกค้าแล้ว")}>
                <Mail className="size-3.5" /> ส่งอีเมลให้ลูกค้า
              </Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => revokeShareToken(doc.id), "เพิกถอนลิงก์แล้ว")} className="text-rose-500 hover:text-rose-600">
                เพิกถอนลิงก์
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => regenerateShareToken(doc.id), "สร้างลิงก์แล้ว")}>
            สร้างลิงก์สาธารณะ
          </Button>
        )}
      </div>
    </div>
  );
}
