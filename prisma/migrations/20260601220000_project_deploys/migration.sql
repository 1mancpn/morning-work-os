-- Per-project deploy rounds (pre/post-deploy checklists).
ALTER TABLE "Project" ADD COLUMN "deploys" TEXT;
