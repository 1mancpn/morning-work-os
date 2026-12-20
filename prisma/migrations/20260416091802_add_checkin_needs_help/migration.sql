ALTER TABLE "CheckIn" ADD COLUMN "needsHelp" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "CheckIn_needsHelp_createdAt_idx" ON "CheckIn"("needsHelp", "createdAt");
