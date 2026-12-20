-- Google Drive link per content item
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "driveUrl" TEXT;
