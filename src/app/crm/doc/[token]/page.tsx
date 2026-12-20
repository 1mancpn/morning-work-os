// หน้าสาธารณะ — ลูกค้าเปิด/พิมพ์เอกสารได้โดยไม่ต้องล็อกอิน (อยู่นอก route group (app) จึงไม่มี auth)
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CrmDocPrint, serializePrintDoc } from "@/components/crm/documents/crm-doc-print";
import { DocPrintButton } from "@/components/crm/documents/doc-print-button";
import { AcceptQuotationButton } from "@/components/crm/documents/accept-quotation-button";
import { A4Frame } from "@/components/crm/documents/a4-frame";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { robots: { index: false, follow: false } };
}

export default async function PublicDocumentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const doc = await prisma.salesDocument.findFirst({
    where: { shareToken: token },
    include: { items: { orderBy: { order: "asc" } } },
  });
  if (!doc) notFound();

  const showAccept = doc.docType === "QUOTATION" && doc.status !== "VOID";

  return (
    <div className="min-h-screen bg-white text-black">
      <DocPrintButton />
      <A4Frame>
        <CrmDocPrint doc={serializePrintDoc(doc)} />
      </A4Frame>
      {showAccept && (
        <div className="px-4 pb-10">
          <AcceptQuotationButton token={token} accepted={doc.status === "ACCEPTED"} />
        </div>
      )}
    </div>
  );
}
