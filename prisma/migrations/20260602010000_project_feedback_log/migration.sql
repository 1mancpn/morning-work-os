-- Structured customer-feedback log per project (dated entries + checklist + linked cards).
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "feedbackLog" TEXT;
