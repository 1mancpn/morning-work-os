-- Allow a share link to be scoped to a single task card (taskId set) instead of the whole board.
ALTER TABLE "ProjectShare" ADD COLUMN IF NOT EXISTS "taskId" TEXT;
CREATE INDEX IF NOT EXISTS "ProjectShare_taskId_idx" ON "ProjectShare"("taskId");
ALTER TABLE "ProjectShare" ADD CONSTRAINT "ProjectShare_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
