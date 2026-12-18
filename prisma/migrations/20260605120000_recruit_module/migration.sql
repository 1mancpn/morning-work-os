-- Recruitment module (รับสมัครงาน): plan / review / publish job posts.
CREATE TYPE "RecruitStatus" AS ENUM ('IDEA', 'DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'CLOSED', 'CANCELLED');

CREATE TABLE "RecruitPost" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" TEXT,
    "headcount" INTEGER,
    "source" TEXT NOT NULL DEFAULT 'OTHER',
    "status" "RecruitStatus" NOT NULL DEFAULT 'IDEA',
    "startAt" TIMESTAMP(3),
    "publishAt" TIMESTAMP(3),
    "closeAt" TIMESTAMP(3),
    "link" TEXT,
    "jd" TEXT,
    "note" TEXT,
    "createdById" TEXT,
    "responsibleId" TEXT,
    "reviewerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RecruitPost_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RecruitPost_status_publishAt_idx" ON "RecruitPost"("status", "publishAt");

ALTER TABLE "RecruitPost" ADD CONSTRAINT "RecruitPost_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RecruitPost" ADD CONSTRAINT "RecruitPost_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RecruitPost" ADD CONSTRAINT "RecruitPost_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
