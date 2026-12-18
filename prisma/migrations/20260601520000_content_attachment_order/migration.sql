-- Draft file ordering within a version (drag to reorder)
ALTER TABLE "ContentAttachment" ADD COLUMN IF NOT EXISTS "order" INTEGER NOT NULL DEFAULT 0;
