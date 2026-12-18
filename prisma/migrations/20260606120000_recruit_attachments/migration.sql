-- รูป/ไฟล์แนบของประกาศรับสมัคร (recruit attachments): image gallery + files.
CREATE TABLE "RecruitAttachment" (
    "id" TEXT NOT NULL,
    "recruitId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "url" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isImage" BOOLEAN NOT NULL DEFAULT false,
    "isVideo" BOOLEAN NOT NULL DEFAULT false,
    "mimeType" TEXT,
    "size" INTEGER,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RecruitAttachment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RecruitAttachment_recruitId_idx" ON "RecruitAttachment"("recruitId");

ALTER TABLE "RecruitAttachment" ADD CONSTRAINT "RecruitAttachment_recruitId_fkey" FOREIGN KEY ("recruitId") REFERENCES "RecruitPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
