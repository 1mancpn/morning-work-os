-- Project notes (system details / IP / files / diagrams)
ALTER TABLE "Project" ADD COLUMN "notes" TEXT;

-- Project meeting schedule
CREATE TABLE "ProjectMeeting" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3),
    "link" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectMeeting_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ProjectMeeting_projectId_startAt_idx" ON "ProjectMeeting"("projectId", "startAt");
ALTER TABLE "ProjectMeeting" ADD CONSTRAINT "ProjectMeeting_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
