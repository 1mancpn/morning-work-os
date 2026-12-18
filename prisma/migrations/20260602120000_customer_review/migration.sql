-- Customer acceptance (UAT): per-card verdict + a per-item acceptance checklist.
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "customerReview" TEXT;
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "customerReviewAt" TIMESTAMP(3);
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "customerReviewBy" TEXT;

CREATE TABLE IF NOT EXISTS "TaskReviewItem" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "note" TEXT,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "order" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TaskReviewItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "TaskReviewItem_taskId_idx" ON "TaskReviewItem"("taskId");
DO $$ BEGIN
  ALTER TABLE "TaskReviewItem" ADD CONSTRAINT "TaskReviewItem_taskId_fkey"
    FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
