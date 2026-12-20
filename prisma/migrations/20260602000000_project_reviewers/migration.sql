-- Project-level reviewer groups (HR / CEO / Codelab Tech) — JSON of user-id arrays.
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "reviewers" TEXT;
