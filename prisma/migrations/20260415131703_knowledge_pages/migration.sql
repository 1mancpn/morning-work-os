CREATE TABLE "KnowledgePage" (
  "id" TEXT NOT NULL,
  "notionId" TEXT NOT NULL,
  "parentId" TEXT,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "icon" TEXT,
  "coverUrl" TEXT,
  "content" TEXT NOT NULL,
  "plainText" TEXT,
  "order" INTEGER NOT NULL DEFAULT 0,
  "archived" BOOLEAN NOT NULL DEFAULT false,
  "lastSyncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "KnowledgePage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "KnowledgePage_notionId_key" ON "KnowledgePage"("notionId");
CREATE UNIQUE INDEX "KnowledgePage_slug_key" ON "KnowledgePage"("slug");
CREATE INDEX "KnowledgePage_parentId_idx" ON "KnowledgePage"("parentId");
CREATE INDEX "KnowledgePage_archived_order_idx" ON "KnowledgePage"("archived", "order");
ALTER TABLE "KnowledgePage" ADD CONSTRAINT "KnowledgePage_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "KnowledgePage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
