-- Backfill missing reasons so the NOT NULL constraint is safe to apply.
UPDATE "LeaveRequest" SET "reason" = '-' WHERE "reason" IS NULL OR "reason" = '';

-- Reclassify legacy OTHER rows as PERSONAL before we drop the enum value.
UPDATE "LeaveRequest" SET "type" = 'PERSONAL' WHERE "type" = 'OTHER';

-- Replace the enum (Postgres can't drop enum values in place).
ALTER TYPE "LeaveType" RENAME TO "LeaveType_old";
CREATE TYPE "LeaveType" AS ENUM ('VACATION', 'SICK', 'PERSONAL');
ALTER TABLE "LeaveRequest" ALTER COLUMN "type" TYPE "LeaveType" USING "type"::text::"LeaveType";
DROP TYPE "LeaveType_old";

-- Make reason required.
ALTER TABLE "LeaveRequest" ALTER COLUMN "reason" SET NOT NULL;
