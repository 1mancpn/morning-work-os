-- เพิ่มเวอร์ชันให้เอกสารขาย: คอลัมน์ version + ตาราง snapshot ของเวอร์ชันเก่า
ALTER TABLE "SalesDocument" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE "SalesDocumentVersion" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "note" TEXT,
    "createdById" TEXT,
    "createdByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalesDocumentVersion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SalesDocumentVersion_documentId_version_key" ON "SalesDocumentVersion"("documentId", "version");
CREATE INDEX "SalesDocumentVersion_documentId_idx" ON "SalesDocumentVersion"("documentId");

ALTER TABLE "SalesDocumentVersion" ADD CONSTRAINT "SalesDocumentVersion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "SalesDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
