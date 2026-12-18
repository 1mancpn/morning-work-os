-- Lightweight per-card bug list (JSON), each bug optionally linked to a feedback entry.
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "bugs" TEXT;
