-- UAT: per-task live link + per-project customer-reviewer name list.
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "uatUrl" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "customerReviewers" TEXT;
