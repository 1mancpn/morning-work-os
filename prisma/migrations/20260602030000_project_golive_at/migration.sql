-- Capture the moment a project first reaches Go-live, for on-time vs target stats.
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "goLiveAt" TIMESTAMP(3);
