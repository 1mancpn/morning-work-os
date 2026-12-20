-- Video/clip script field
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "script" TEXT;
