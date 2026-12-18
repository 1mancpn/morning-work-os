import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm-access";
import { prisma } from "@/lib/prisma";
import { CrmDocPrint, type PrintDoc } from "@/components/crm/documents/crm-doc-print";
import { DocPrintButton } from "@/components/crm/documents/doc-print-button";
import { A4Frame } from "@/components/crm/documents/a4-frame";
import { formatThaiDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

// ดูเอกสารเวอร์ชันเก่า (snapshot) — อ่านอย่างเดียว เลขเอกสารเดิม
export default async function DocumentVersionPage({ params }: { params: Promise<{ id: string; v: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const { id, v } = await params;
  const version = Number(v);
  if (!Number.isInteger(version)) notFound();

  const snap = await prisma.salesDocumentVersion.findUnique({
    where: { documentId_version: { documentId: id, version } },
    select: { snapshot: true, note: true, createdByName: true, createdAt: true },
  });
  if (!snap) notFound();

  const doc = snap.snapshot as unknown as PrintDoc;

  return (
    <div className="min-h-screen bg-white text-black">
      <div className="crm-no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
        <span>
          กำลังดู <b>เวอร์ชัน {version}</b> (เก่า){doc.number ? ` · ${doc.number}` : ""} — บันทึก {formatThaiDate(snap.createdAt)}
          {snap.createdByName ? ` · ${snap.createdByName}` : ""}
          {snap.note ? ` · “${snap.note}”` : ""}
        </span>
        <Link href={`/crm/documents/${id}`} className="inline-flex items-center gap-1 font-medium underline">
          <ArrowLeft className="size-3.5" /> กลับไปเวอร์ชันปัจจุบัน
        </Link>
      </div>
      <DocPrintButton />
      <A4Frame>
        <CrmDocPrint doc={doc} />
      </A4Frame>
    </div>
  );
}
