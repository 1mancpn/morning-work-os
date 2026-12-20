-- Content module: extra workflow statuses, brief + multiple ref links, shared credential vault.

-- 1) New ContentStatus values (PG 12+ allows ADD VALUE; not used in this same migration).
ALTER TYPE "ContentStatus" ADD VALUE IF NOT EXISTS 'IN_PROGRESS';
ALTER TYPE "ContentStatus" ADD VALUE IF NOT EXISTS 'REVIEW';
ALTER TYPE "ContentStatus" ADD VALUE IF NOT EXISTS 'READY';

-- 2) ContentItem: brief + reference links (JSON array stored as text)
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "refs" TEXT;
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "brief" TEXT;

-- 3) Shared content credential vault (single row, id = 'singleton')
CREATE TABLE IF NOT EXISTS "ContentVault" (
    "id" TEXT NOT NULL,
    "data" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContentVault_pkey" PRIMARY KEY ("id")
);
