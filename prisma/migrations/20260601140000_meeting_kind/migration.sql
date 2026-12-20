-- Distinguish meetings from training sessions stored in the same table.
ALTER TABLE "ProjectMeeting" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'meeting';
