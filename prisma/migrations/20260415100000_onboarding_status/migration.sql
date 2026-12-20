-- Onboarding status + personal integration fields

CREATE TYPE "UserStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

ALTER TABLE "User"
  ADD COLUMN "status" "UserStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "department" TEXT,
  ADD COLUMN "employeeId" TEXT,
  ADD COLUMN "birthday" TIMESTAMP(3),
  ADD COLUMN "startDate" TIMESTAMP(3),
  ADD COLUMN "bio" TEXT,
  ADD COLUMN "lineLinkCode" TEXT,
  ADD COLUMN "lineLinkedAt" TIMESTAMP(3),
  ADD COLUMN "jiraHost" TEXT,
  ADD COLUMN "jiraEmail" TEXT,
  ADD COLUMN "jiraToken" TEXT,
  ADD COLUMN "jiraLinkedAt" TIMESTAMP(3),
  ADD COLUMN "approvedAt" TIMESTAMP(3),
  ADD COLUMN "approvedBy" TEXT,
  ADD COLUMN "rejectedReason" TEXT;

-- Flip active default to false for new users; existing users keep current active
ALTER TABLE "User" ALTER COLUMN "active" SET DEFAULT false;

-- Set existing users (pre-onboarding) as APPROVED + active so they're not locked out
UPDATE "User" SET "status" = 'APPROVED', "approvedAt" = "createdAt" WHERE "status" = 'PENDING';

CREATE UNIQUE INDEX "User_employeeId_key" ON "User"("employeeId");
CREATE UNIQUE INDEX "User_lineLinkCode_key" ON "User"("lineLinkCode");
CREATE INDEX "User_status_idx" ON "User"("status");
