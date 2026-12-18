-- ContentItem assignment: ผู้รับผิดชอบ / ผู้ทำ / ผู้ตรวจงาน / ผู้โพสต์
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "responsibleId" TEXT;
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "doerId" TEXT;
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "reviewerId" TEXT;
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "posterId" TEXT;

ALTER TABLE "ContentItem" ADD CONSTRAINT "ContentItem_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ContentItem" ADD CONSTRAINT "ContentItem_doerId_fkey" FOREIGN KEY ("doerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ContentItem" ADD CONSTRAINT "ContentItem_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ContentItem" ADD CONSTRAINT "ContentItem_posterId_fkey" FOREIGN KEY ("posterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
