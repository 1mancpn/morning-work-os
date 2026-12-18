-- "เพจ" (brand) that owns channels.
CREATE TABLE "ContentPage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ContentPage_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Channel" ADD COLUMN "pageId" TEXT;
CREATE INDEX "Channel_pageId_idx" ON "Channel"("pageId");
ALTER TABLE "Channel" ADD CONSTRAINT "Channel_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "ContentPage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
