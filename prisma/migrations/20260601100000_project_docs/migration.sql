-- Per-project free-form docs: feedback + go-live notes
ALTER TABLE "Project" ADD COLUMN "feedback" TEXT;
ALTER TABLE "Project" ADD COLUMN "golive" TEXT;
