-- Meeting lifecycle: status + summary + proposer; tasks as action items.
ALTER TABLE "ProjectMeeting" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'scheduled';
ALTER TABLE "ProjectMeeting" ADD COLUMN "summary" TEXT;
ALTER TABLE "ProjectMeeting" ADD COLUMN "proposedById" TEXT;
ALTER TABLE "ProjectMeeting" ADD CONSTRAINT "ProjectMeeting_proposedById_fkey"
    FOREIGN KEY ("proposedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Task" ADD COLUMN "meetingId" TEXT;
ALTER TABLE "Task" ADD CONSTRAINT "Task_meetingId_fkey"
    FOREIGN KEY ("meetingId") REFERENCES "ProjectMeeting"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Task_meetingId_idx" ON "Task"("meetingId");
