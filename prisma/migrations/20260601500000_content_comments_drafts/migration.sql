-- Content comments (with attachments) + draft file versioning.

-- 1) ContentComment table
CREATE TABLE IF NOT EXISTS "ContentComment" (
    "id" TEXT NOT NULL,
    "contentItemId" TEXT NOT NULL,
    "authorId" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContentComment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ContentComment_contentItemId_createdAt_idx" ON "ContentComment"("contentItemId", "createdAt");
ALTER TABLE "ContentComment" ADD CONSTRAINT "ContentComment_contentItemId_fkey" FOREIGN KEY ("contentItemId") REFERENCES "ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContentComment" ADD CONSTRAINT "ContentComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 1b) QA checklist (ตรวจก่อนโพสต์) stored as JSON on the item
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "checklist" TEXT;

-- 2) ContentAttachment: comment link, kind, version, video flag, mime
ALTER TABLE "ContentAttachment" ADD COLUMN IF NOT EXISTS "commentId" TEXT;
ALTER TABLE "ContentAttachment" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'file';
ALTER TABLE "ContentAttachment" ADD COLUMN IF NOT EXISTS "version" INTEGER;
ALTER TABLE "ContentAttachment" ADD COLUMN IF NOT EXISTS "isVideo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ContentAttachment" ADD COLUMN IF NOT EXISTS "mimeType" TEXT;
CREATE INDEX IF NOT EXISTS "ContentAttachment_commentId_idx" ON "ContentAttachment"("commentId");
ALTER TABLE "ContentAttachment" ADD CONSTRAINT "ContentAttachment_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "ContentComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
