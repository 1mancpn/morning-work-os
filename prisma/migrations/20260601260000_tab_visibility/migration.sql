-- Per-project, per-tab visibility (which members can see each tab).
ALTER TABLE "Project" ADD COLUMN "tabVisibility" TEXT;
