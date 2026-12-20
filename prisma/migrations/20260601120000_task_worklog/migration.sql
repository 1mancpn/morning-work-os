-- Task work log (time tracking)
CREATE TABLE "TaskWorklog" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "note" TEXT,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaskWorklog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TaskWorklog_taskId_loggedAt_idx" ON "TaskWorklog"("taskId", "loggedAt");
ALTER TABLE "TaskWorklog" ADD CONSTRAINT "TaskWorklog_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskWorklog" ADD CONSTRAINT "TaskWorklog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
