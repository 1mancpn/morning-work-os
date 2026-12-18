-- File / image attachments for content items.
CREATE TABLE IF NOT EXISTS "ContentAttachment" (
    "id" TEXT NOT NULL,
    "contentItemId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isImage" BOOLEAN NOT NULL DEFAULT false,
    "size" INTEGER,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContentAttachment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ContentAttachment_contentItemId_idx" ON "ContentAttachment"("contentItemId");

ALTER TABLE "ContentAttachment" ADD CONSTRAINT "ContentAttachment_contentItemId_fkey"
    FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
